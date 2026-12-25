(() => {
    const EVENTS_STORAGE_KEY = 'countdown_events_v2';
    const LEGACY_STORAGE_KEY = 'countdown_launch_config_v1';
    const THEME_STORAGE_KEY = 'countdown_theme_v1';
    const CHIME_STORAGE_KEY = 'countdown_chime_v1';
    const TIMEZONE_STORAGE_KEY = 'countdown_timezone_v1';

    const DEFAULT_HEADLINE = 'We are opening up soon!';
    const DEFAULT_OFFSET_DAYS = 30;
    const SECOND_MS = 1000;
    const MINUTE_MS = SECOND_MS * 60;
    const HOUR_MS = MINUTE_MS * 60;
    const DAY_MS = HOUR_MS * 24;

    const elements = {
        countdown: document.querySelector('.countdown'),
        celebrationCanvas: document.getElementById('celebration-canvas'),
        eventSwitcher: document.getElementById('event-switcher'),
        eventCountSummary: document.getElementById('event-count-summary'),
        kickerStatus: document.getElementById('kicker-status'),
        targetDateShort: document.getElementById('target-date-short'),
        targetDateFull: document.getElementById('target-date-full'),
        timezoneSelect: document.getElementById('timezone-select'),
        heroHeading: document.getElementById('hero-heading'),
        heroSubtitle: document.getElementById('hero-subtitle'),
        progressBar: document.getElementById('progress-bar'),
        progressFill: document.getElementById('progress-fill'),
        progressLabel: document.getElementById('progress-label'),
        openEditorBtn: document.getElementById('open-editor-btn'),
        heroEditBtn: document.getElementById('hero-edit-btn'),
        newEventBtn: document.getElementById('new-event-btn'),
        shareLinkBtn: document.getElementById('share-link-btn'),
        shareBtnLabel: document.getElementById('share-btn-label'),
        calendarMenuWrap: document.getElementById('calendar-menu-wrap'),
        calendarMenuBtn: document.getElementById('calendar-menu-btn'),
        calendarDropdown: document.getElementById('calendar-dropdown'),
        downloadIcsBtn: document.getElementById('download-ics-btn'),
        googleCalendarLink: document.getElementById('google-calendar-link'),
        replayCelebrationBtn: document.getElementById('replay-celebration-btn'),
        chimeToggleBtn: document.getElementById('chime-toggle-btn'),
        chimeLabel: document.getElementById('chime-label'),
        themeToggleBtn: document.getElementById('theme-toggle-btn'),
        themeLabel: document.getElementById('theme-label'),
        fullscreenToggleBtn: document.getElementById('fullscreen-toggle-btn'),
        fullscreenLabel: document.getElementById('fullscreen-label'),
        exitFullscreenBtn: document.getElementById('exit-fullscreen-btn'),
        liveAnnouncement: document.getElementById('live-announcement'),
        editorDialog: document.getElementById('date-editor'),
        editorTitle: document.getElementById('editor-title'),
        editorForm: document.getElementById('editor-form'),
        closeEditorBtn: document.getElementById('close-editor-btn'),
        cancelEditorBtn: document.getElementById('cancel-editor-btn'),
        resetDefaultBtn: document.getElementById('reset-default-btn'),
        deleteEventBtn: document.getElementById('delete-event-btn'),
        saveEditorBtn: document.getElementById('save-editor-btn'),
        headlineInput: document.getElementById('headline-input'),
        datetimeInput: document.getElementById('datetime-input'),
        formError: document.getElementById('form-error'),
        presetButtons: document.querySelectorAll('[data-offset-seconds]'),
        units: {
            days: document.getElementById('days-value'),
            hours: document.getElementById('hours-value'),
            minutes: document.getElementById('minutes-value'),
            seconds: document.getElementById('seconds-value'),
        },
    };

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const lastRendered = {
        days: null,
        hours: null,
        minutes: null,
        seconds: null,
    };

    let timerId = null;
    let copyTimeoutId = null;
    let celebrationAnimId = null;
    let celebrateClassTimeoutId = null;
    let lastRenderedComplete = null;
    let lastRenderedMetaKey = null;
    let armedForEventId = null;
    let editorMode = 'edit';
    let audioCtx = null;

    function generateId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
        return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function createDefaultEvent() {
        const now = Date.now();
        const target = new Date(now + DEFAULT_OFFSET_DAYS * DAY_MS);
        target.setSeconds(0, 0);
        return {
            id: generateId(),
            headline: DEFAULT_HEADLINE,
            targetMs: target.getTime(),
            createdMs: now,
        };
    }

    function normalizeEvent(raw) {
        if (!raw || typeof raw !== 'object') return null;
        if (typeof raw.targetMs !== 'number' || !Number.isFinite(raw.targetMs)) return null;
        const headline =
            typeof raw.headline === 'string' && raw.headline.trim().length > 0
                ? raw.headline.trim().slice(0, 72)
                : DEFAULT_HEADLINE;
        const createdMs =
            typeof raw.createdMs === 'number' && Number.isFinite(raw.createdMs)
                ? raw.createdMs
                : Math.min(Date.now(), raw.targetMs - DAY_MS);
        const id = typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : generateId();
        return { id, headline, targetMs: raw.targetMs, createdMs };
    }

    function parseTimestampParam(rawValue) {
        if (!rawValue) return null;
        if (/^\d+$/.test(rawValue.trim())) {
            const numeric = Number(rawValue.trim());
            return Number.isFinite(numeric) ? numeric : null;
        }
        const parsed = new Date(rawValue).getTime();
        return Number.isFinite(parsed) ? parsed : null;
    }

    function readStoredState() {
        try {
            const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                const events = Array.isArray(parsed.events)
                    ? parsed.events.map(normalizeEvent).filter(Boolean)
                    : [];
                if (events.length > 0) {
                    const activeExists = events.some((ev) => ev.id === parsed.activeId);
                    return {
                        activeId: activeExists ? parsed.activeId : events[0].id,
                        events,
                    };
                }
            }

            // Migrate legacy single-countdown configuration if present
            const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
            if (legacyRaw) {
                const legacyParsed = JSON.parse(legacyRaw);
                const migrated = normalizeEvent({
                    id: generateId(),
                    headline: legacyParsed.headline,
                    targetMs: legacyParsed.targetMs,
                    createdMs: Math.min(Date.now(), legacyParsed.targetMs - DEFAULT_OFFSET_DAYS * DAY_MS),
                });
                if (migrated) {
                    return { activeId: migrated.id, events: [migrated] };
                }
            }
        } catch {
            // Fall through to default state
        }

        const initial = createDefaultEvent();
        return { activeId: initial.id, events: [initial] };
    }

    function saveState() {
        try {
            window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Ignore quota or privacy-mode storage errors
        }
    }

    function isValidTimeZone(tz) {
        if (!tz || tz === 'local') return true;
        try {
            new Intl.DateTimeFormat(undefined, { timeZone: tz });
            return true;
        } catch {
            return false;
        }
    }

    let selectedTimezone = (() => {
        try {
            const saved = window.localStorage.getItem(TIMEZONE_STORAGE_KEY);
            return saved && isValidTimeZone(saved) ? saved : 'local';
        } catch {
            return 'local';
        }
    })();

    function importSharedUrlIfPresent() {
        const params = new URLSearchParams(window.location.search);
        const tzParam = params.get('tz');
        if (tzParam && isValidTimeZone(tzParam)) {
            selectedTimezone = tzParam;
            try {
                window.localStorage.setItem(TIMEZONE_STORAGE_KEY, tzParam);
            } catch {
                // Ignore storage errors
            }
        }

        const dateParam = params.get('date');
        if (!dateParam) return;

        const targetMs = parseTimestampParam(dateParam);
        if (targetMs === null) return;

        const rawTitle = params.get('title');
        const headline =
            rawTitle && rawTitle.trim().length > 0
                ? rawTitle.trim().slice(0, 72)
                : DEFAULT_HEADLINE;

        const startParam = parseTimestampParam(params.get('start'));
        const now = Date.now();
        const createdMs =
            startParam !== null && startParam < targetMs
                ? startParam
                : Math.min(now, targetMs - DAY_MS);

        const existing = state.events.find(
            (ev) => ev.headline === headline && Math.abs(ev.targetMs - targetMs) < 1000
        );

        if (existing) {
            state.activeId = existing.id;
            if (startParam !== null && startParam < targetMs) {
                existing.createdMs = startParam;
            }
        } else {
            const sharedEvent = {
                id: generateId(),
                headline,
                targetMs,
                createdMs,
            };
            state.events.unshift(sharedEvent);
            state.activeId = sharedEvent.id;
        }

        saveState();
    }

    const state = readStoredState();
    importSharedUrlIfPresent();
    saveState();

    function getActiveEvent() {
        return state.events.find((ev) => ev.id === state.activeId) || state.events[0];
    }

    function buildShareUrl(event) {
        const url = new URL(window.location.href);
        url.search = '';
        url.searchParams.set('title', event.headline);
        url.searchParams.set('date', new Date(event.targetMs).toISOString());
        url.searchParams.set('start', String(Math.round(event.createdMs)));
        if (selectedTimezone !== 'local') {
            url.searchParams.set('tz', selectedTimezone);
        }
        return url.toString();
    }

    function syncUrlIfQueryActive() {
        if (!window.location.search) return;
        const active = getActiveEvent();
        window.history.replaceState(null, '', buildShareUrl(active));
    }

    /* Theme management */
    function getStoredTheme() {
        try {
            return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
        } catch {
            return 'light';
        }
    }

    function applyTheme(theme) {
        const isDark = theme === 'dark';
        document.documentElement.classList.toggle('dark', isDark);
        elements.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
        elements.themeLabel.textContent = isDark ? 'Light mode' : 'Dark mode';
    }

    function toggleTheme() {
        const nextTheme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
        applyTheme(nextTheme);
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
        } catch {
            // Ignore storage errors
        }
    }

    /* Chime & Web Audio API */
    let chimeEnabled = (() => {
        try {
            return window.localStorage.getItem(CHIME_STORAGE_KEY) === 'on';
        } catch {
            return false;
        }
    })();

    function renderChimeToggle() {
        elements.chimeToggleBtn.setAttribute('aria-pressed', String(chimeEnabled));
        elements.chimeLabel.textContent = chimeEnabled ? 'Chime on' : 'Chime off';
    }

    function ensureAudioContext() {
        const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextCtor) return null;
        if (!audioCtx) {
            audioCtx = new AudioContextCtor();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playChime(isPreview = false) {
        if (!chimeEnabled && !isPreview) return;
        const ctx = ensureAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const notes = isPreview ? [523.25, 783.99] : [523.25, 659.25, 783.99, 1046.5];
        const spacing = isPreview ? 0.11 : 0.14;
        const duration = isPreview ? 0.45 : 0.9;
        const peakGain = isPreview ? 0.08 : 0.11;

        notes.forEach((freq, index) => {
            const start = now + index * spacing;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);

            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(start);
            osc.stop(start + duration + 0.02);
        });
    }

    function toggleChime() {
        chimeEnabled = !chimeEnabled;
        renderChimeToggle();
        try {
            window.localStorage.setItem(CHIME_STORAGE_KEY, chimeEnabled ? 'on' : 'off');
        } catch {
            // Ignore storage errors
        }
        if (chimeEnabled) {
            playChime(true);
            announce('Completion chime enabled.');
        } else {
            announce('Completion chime muted.');
        }
    }

    /* Celebration Canvas Burst */
    function triggerCelebration({ playSound = true } = {}) {
        elements.countdown.classList.remove('is-celebrating');
        void elements.countdown.offsetWidth;
        elements.countdown.classList.add('is-celebrating');

        window.clearTimeout(celebrateClassTimeoutId);
        celebrateClassTimeoutId = window.setTimeout(() => {
            elements.countdown.classList.remove('is-celebrating');
        }, 760);

        if (playSound) {
            playChime(false);
        }

        if (reducedMotionQuery.matches) return;

        const canvas = elements.celebrationCanvas;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (celebrationAnimId !== null) {
            window.cancelAnimationFrame(celebrationAnimId);
            celebrationAnimId = null;
        }

        const isDark = document.documentElement.classList.contains('dark');
        const palette = isDark
            ? ['#d98e4a', '#e8b37b', '#f5efe8', '#b86b2b', '#e5a05f']
            : ['#8c5220', '#b56e30', '#d99b5e', '#4f2c10', '#e5d5c3'];

        const particles = [];
        const origins = [0.2, 0.4, 0.6, 0.8];
        origins.forEach((xFactor) => {
            for (let i = 0; i < 12; i += 1) {
                const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
                const speed = 2.6 + Math.random() * 4.4;
                particles.push({
                    x: rect.width * xFactor + (Math.random() - 0.5) * 20,
                    y: rect.height * 0.48,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 1.2,
                    size: 4 + Math.random() * 4.5,
                    color: palette[Math.floor(Math.random() * palette.length)],
                    rotation: Math.random() * Math.PI * 2,
                    spin: (Math.random() - 0.5) * 0.22,
                    alpha: 1,
                });
            }
        });

        const startTime = performance.now();
        const maxDuration = 1750;

        function frame(now) {
            const elapsed = now - startTime;
            ctx.clearRect(0, 0, rect.width, rect.height);

            let activeCount = 0;
            for (const p of particles) {
                p.vy += 0.14;
                p.vx *= 0.99;
                p.x += p.vx;
                p.y += p.vy;
                p.rotation += p.spin;
                if (elapsed > maxDuration * 0.55) {
                    p.alpha = Math.max(0, 1 - (elapsed - maxDuration * 0.55) / (maxDuration * 0.45));
                }

                if (p.alpha > 0.01 && p.y < rect.height + 20) {
                    activeCount += 1;
                    ctx.save();
                    ctx.globalAlpha = p.alpha;
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rotation);
                    ctx.fillStyle = p.color;
                    ctx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
                    ctx.restore();
                }
            }

            if (activeCount > 0 && elapsed < maxDuration) {
                celebrationAnimId = window.requestAnimationFrame(frame);
            } else {
                ctx.clearRect(0, 0, rect.width, rect.height);
                celebrationAnimId = null;
            }
        }

        celebrationAnimId = window.requestAnimationFrame(frame);
    }

    /* Formatting & Helpers */
    function padTwo(value) {
        return String(value).padStart(2, '0');
    }

    function toDateTimeLocalValue(timestampMs) {
        const date = new Date(timestampMs);
        const year = date.getFullYear();
        const month = padTwo(date.getMonth() + 1);
        const day = padTwo(date.getDate());
        const hours = padTwo(date.getHours());
        const minutes = padTwo(date.getMinutes());
        const seconds = padTwo(date.getSeconds());
        return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
    }

    function formatShortDate(timestampMs) {
        const options = {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        };
        if (selectedTimezone !== 'local') {
            options.timeZone = selectedTimezone;
        }
        return new Intl.DateTimeFormat(undefined, options).format(new Date(timestampMs));
    }

    function formatFullDate(timestampMs) {
        const options = {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short',
        };
        if (selectedTimezone !== 'local') {
            options.timeZone = selectedTimezone;
        }
        return new Intl.DateTimeFormat(undefined, options).format(new Date(timestampMs));
    }

    function initTimezoneSelect() {
        const select = elements.timezoneSelect;
        try {
            const parts = new Intl.DateTimeFormat(undefined, {
                timeZoneName: 'short',
            }).formatToParts(new Date());
            const localAbbr = parts.find((p) => p.type === 'timeZoneName')?.value;
            const localOption = select.querySelector('option[value="local"]');
            if (localOption && localAbbr) {
                localOption.textContent = `Local time (${localAbbr})`;
            }
        } catch {
            // Keep default "Local time" label
        }

        if (selectedTimezone !== 'local') {
            const exists = Array.from(select.options).some((opt) => opt.value === selectedTimezone);
            if (!exists) {
                const customOpt = document.createElement('option');
                customOpt.value = selectedTimezone;
                customOpt.textContent = selectedTimezone.replace(/_/g, ' ');
                select.appendChild(customOpt);
            }
        }

        select.value = selectedTimezone;
    }

    /* Calendar Export (.ics & Google Calendar) */
    function formatUtcCalendarStamp(timestampMs) {
        const date = new Date(timestampMs);
        return (
            date.getUTCFullYear() +
            padTwo(date.getUTCMonth() + 1) +
            padTwo(date.getUTCDate()) +
            'T' +
            padTwo(date.getUTCHours()) +
            padTwo(date.getUTCMinutes()) +
            padTwo(date.getUTCSeconds()) +
            'Z'
        );
    }

    function escapeIcsText(text) {
        return String(text)
            .replace(/\\/g, '\\\\')
            .replace(/;/g, '\\;')
            .replace(/,/g, '\\,')
            .replace(/\r?\n/g, '\\n');
    }

    function buildGoogleCalendarUrl(event) {
        const startStamp = formatUtcCalendarStamp(event.targetMs);
        const endStamp = formatUtcCalendarStamp(event.targetMs + 30 * MINUTE_MS);
        const url = new URL('https://calendar.google.com/calendar/render');
        url.searchParams.set('action', 'TEMPLATE');
        url.searchParams.set('text', event.headline);
        url.searchParams.set('dates', `${startStamp}/${endStamp}`);
        url.searchParams.set('details', `Countdown link: ${buildShareUrl(event)}`);
        if (selectedTimezone !== 'local') {
            url.searchParams.set('ctz', selectedTimezone);
        }
        return url.toString();
    }

    function downloadIcsFile(event) {
        const nowStamp = formatUtcCalendarStamp(Date.now());
        const startStamp = formatUtcCalendarStamp(event.targetMs);
        const endStamp = formatUtcCalendarStamp(event.targetMs + 30 * MINUTE_MS);
        const shareUrl = buildShareUrl(event);
        const uid = `${event.id}@countdown.local`;

        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Countdown//Launch Timer//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'BEGIN:VEVENT',
            `UID:${uid}`,
            `DTSTAMP:${nowStamp}`,
            `DTSTART:${startStamp}`,
            `DTEND:${endStamp}`,
            `SUMMARY:${escapeIcsText(event.headline)}`,
            `DESCRIPTION:${escapeIcsText(`Scheduled via Countdown\n${shareUrl}`)}`,
            `URL:${shareUrl}`,
            'END:VEVENT',
            'END:VCALENDAR',
        ];

        const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        const slug =
            event.headline
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')
                .slice(0, 40) || 'countdown-event';

        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `${slug}.ics`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        announce(`Downloaded calendar file for ${event.headline}.`);
    }

    function setCalendarMenuOpen(open) {
        elements.calendarDropdown.hidden = !open;
        elements.calendarMenuWrap.classList.toggle('is-open', open);
        elements.calendarMenuBtn.setAttribute('aria-expanded', String(open));
    }

    /* Fullscreen Presentation Mode */
    function renderFullscreenState(isActive) {
        document.documentElement.classList.toggle('is-fullscreen', isActive);
        elements.fullscreenToggleBtn.setAttribute('aria-pressed', String(isActive));
        elements.fullscreenLabel.textContent = isActive ? 'Exit fullscreen' : 'Fullscreen';
        elements.exitFullscreenBtn.hidden = !isActive;
    }

    async function enterFullscreen() {
        setCalendarMenuOpen(false);
        renderFullscreenState(true);
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
            try {
                await document.documentElement.requestFullscreen();
            } catch {
                // Iframe environments may restrict native fullscreen; CSS fullscreen mode remains active
            }
        }
        announce('Entered fullscreen presentation mode.');
    }

    async function exitFullscreen() {
        renderFullscreenState(false);
        if (document.fullscreenElement && document.exitFullscreen) {
            try {
                await document.exitFullscreen();
            } catch {
                // Ignore if already exited
            }
        }
        announce('Exited fullscreen presentation mode.');
    }

    function toggleFullscreen() {
        if (document.documentElement.classList.contains('is-fullscreen')) {
            exitFullscreen();
        } else {
            enterFullscreen();
        }
    }

    function formatCompactRemaining(targetMs, now) {
        const gap = targetMs - now;
        if (gap <= 0) return 'Done';
        if (gap >= DAY_MS) return `${Math.floor(gap / DAY_MS)}d`;
        if (gap >= HOUR_MS) return `${Math.floor(gap / HOUR_MS)}h`;
        if (gap >= MINUTE_MS) return `${Math.floor(gap / MINUTE_MS)}m`;
        return `${Math.ceil(gap / SECOND_MS)}s`;
    }

    function announce(message) {
        elements.liveAnnouncement.textContent = message;
    }

    /* Event Switcher Rendering */
    function renderEventSwitcher() {
        const active = getActiveEvent();
        const now = Date.now();
        elements.eventSwitcher.textContent = '';

        state.events.forEach((ev) => {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = `event-tab${ev.id === active.id ? ' is-active' : ''}`;
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-selected', String(ev.id === active.id));
            tab.dataset.eventId = ev.id;

            const titleSpan = document.createElement('span');
            titleSpan.className = 'event-tab-title';
            titleSpan.textContent = ev.headline;

            const timeSpan = document.createElement('span');
            timeSpan.className = 'event-tab-time';
            timeSpan.dataset.tabTimeFor = ev.id;
            timeSpan.textContent = formatCompactRemaining(ev.targetMs, now);

            tab.appendChild(titleSpan);
            tab.appendChild(timeSpan);

            tab.addEventListener('click', () => {
                if (state.activeId === ev.id) return;
                selectEvent(ev.id);
            });

            elements.eventSwitcher.appendChild(tab);
        });

        const count = state.events.length;
        elements.eventCountSummary.textContent = `${count} ${count === 1 ? 'countdown' : 'countdowns'} saved`;
    }

    function updateSwitcherBadges(now) {
        const badges = elements.eventSwitcher.querySelectorAll('[data-tab-time-for]');
        badges.forEach((badge) => {
            const ev = state.events.find((item) => item.id === badge.dataset.tabTimeFor);
            if (!ev) return;
            const nextLabel = formatCompactRemaining(ev.targetMs, now);
            if (badge.textContent !== nextLabel) {
                badge.textContent = nextLabel;
            }
        });
    }

    function selectEvent(eventId) {
        state.activeId = eventId;
        saveState();
        resetRenderedDigits();
        lastRenderedComplete = null;
        lastRenderedMetaKey = null;
        armedForEventId = null;
        renderEventSwitcher();
        syncUrlIfQueryActive();
        tick();
    }

    function resetRenderedDigits() {
        lastRendered.days = null;
        lastRendered.hours = null;
        lastRendered.minutes = null;
        lastRendered.seconds = null;
    }

    function renderStaticMeta(active, isComplete) {
        const metaKey = `${active.id}|${active.targetMs}|${active.headline}|${selectedTimezone}`;
        if (lastRenderedComplete === isComplete && lastRenderedMetaKey === metaKey) {
            return;
        }
        lastRenderedComplete = isComplete;
        lastRenderedMetaKey = metaKey;

        elements.heroHeading.textContent = active.headline;
        elements.targetDateShort.textContent = formatShortDate(active.targetMs);
        elements.targetDateFull.textContent = formatFullDate(active.targetMs);
        elements.googleCalendarLink.href = buildGoogleCalendarUrl(active);
        elements.countdown.classList.toggle('is-complete', isComplete);
        elements.replayCelebrationBtn.hidden = !isComplete;

        if (isComplete) {
            elements.kickerStatus.textContent = 'Target reached';
            elements.heroSubtitle.textContent =
                'The scheduled launch date has arrived. Choose a new future date or switch to another saved countdown.';
        } else {
            elements.kickerStatus.textContent = 'Launching soon';
            elements.heroSubtitle.textContent =
                'A quiet countdown to opening day. Adjust the target date anytime and share your schedule with a single link.';
        }
    }

    function updateProgress(active, now, isComplete) {
        let ratio = 1;
        if (!isComplete) {
            const total = active.targetMs - active.createdMs;
            if (total > 0) {
                ratio = Math.max(0, Math.min(1, (now - active.createdMs) / total));
            } else {
                ratio = 0;
            }
        }
        const pct = Math.round(ratio * 100);
        elements.progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
        elements.progressBar.setAttribute('aria-valuenow', String(pct));
        elements.progressLabel.textContent = `${pct}% elapsed`;
    }

    function createDigitSlot(char) {
        const slot = document.createElement('span');
        slot.className = 'digit-slot';

        const inner = document.createElement('span');
        inner.className = 'digit-char';
        inner.textContent = char;

        slot.appendChild(inner);
        return slot;
    }

    function updateUnitDigits(unitKey, nextText) {
        const container = elements.units[unitKey];
        const prevText = lastRendered[unitKey];

        if (prevText === nextText) return;

        if (prevText === null || prevText.length !== nextText.length) {
            container.textContent = '';
            for (const ch of nextText) {
                container.appendChild(createDigitSlot(ch));
            }
            lastRendered[unitKey] = nextText;
            return;
        }

        const slots = container.children;
        const animate = !reducedMotionQuery.matches;

        for (let i = 0; i < nextText.length; i += 1) {
            const nextChar = nextText[i];
            if (prevText[i] === nextChar) continue;

            const slot = slots[i];
            if (!slot) continue;

            if (!animate) {
                const onlyChild = slot.firstElementChild;
                if (onlyChild) {
                    onlyChild.textContent = nextChar;
                }
                continue;
            }

            const staleExits = slot.querySelectorAll('.digit-char--exit');
            staleExits.forEach((node) => node.remove());

            const current = slot.lastElementChild;
            if (current) {
                current.classList.remove('digit-char--enter');
                current.classList.add('digit-char--exit');
                current.addEventListener(
                    'animationend',
                    () => {
                        current.remove();
                    },
                    { once: true }
                );
            }

            const incoming = document.createElement('span');
            incoming.className = 'digit-char digit-char--enter';
            incoming.textContent = nextChar;
            slot.appendChild(incoming);
        }

        lastRendered[unitKey] = nextText;
    }

    function stopTimer() {
        if (timerId !== null) {
            window.clearTimeout(timerId);
            timerId = null;
        }
    }

    function tick() {
        const active = getActiveEvent();
        const now = Date.now();
        const gap = active.targetMs - now;
        const isComplete = gap <= 0;

        updateSwitcherBadges(now);
        updateProgress(active, now, isComplete);

        if (isComplete) {
            updateUnitDigits('days', '00');
            updateUnitDigits('hours', '00');
            updateUnitDigits('minutes', '00');
            updateUnitDigits('seconds', '00');
            renderStaticMeta(active, true);
            stopTimer();

            if (armedForEventId === active.id) {
                armedForEventId = null;
                triggerCelebration({ playSound: true });
                announce(`${active.headline} has reached zero.`);
            }
            return;
        }

        armedForEventId = active.id;

        const days = Math.floor(gap / DAY_MS);
        const hours = Math.floor((gap % DAY_MS) / HOUR_MS);
        const minutes = Math.floor((gap % HOUR_MS) / MINUTE_MS);
        const seconds = Math.floor((gap % MINUTE_MS) / SECOND_MS);

        updateUnitDigits('days', padTwo(days));
        updateUnitDigits('hours', padTwo(hours));
        updateUnitDigits('minutes', padTwo(minutes));
        updateUnitDigits('seconds', padTwo(seconds));
        renderStaticMeta(active, false);

        const remainder = gap % SECOND_MS;
        const delay = remainder > 20 ? remainder + 12 : SECOND_MS;
        stopTimer();
        timerId = window.setTimeout(tick, delay);
    }

    /* Share Link */
    async function copyShareLink() {
        const active = getActiveEvent();
        const shareUrl = buildShareUrl(active);
        let copied = false;

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(shareUrl);
                copied = true;
            } catch {
                copied = false;
            }
        }

        if (!copied) {
            const temp = document.createElement('textarea');
            temp.value = shareUrl;
            temp.setAttribute('readonly', '');
            temp.style.position = 'fixed';
            temp.style.opacity = '0';
            document.body.appendChild(temp);
            temp.select();
            try {
                copied = document.execCommand('copy');
            } catch {
                copied = false;
            }
            temp.remove();
        }

        if (copied) {
            elements.shareLinkBtn.classList.add('is-copied');
            elements.shareBtnLabel.textContent = 'Link copied';
            announce('Share link copied to clipboard.');
            window.clearTimeout(copyTimeoutId);
            copyTimeoutId = window.setTimeout(() => {
                elements.shareLinkBtn.classList.remove('is-copied');
                elements.shareBtnLabel.textContent = 'Copy share link';
            }, 2200);
        } else {
            window.history.replaceState(null, '', shareUrl);
            elements.shareBtnLabel.textContent = 'URL updated';
            announce('Share URL updated in the address bar.');
            window.clearTimeout(copyTimeoutId);
            copyTimeoutId = window.setTimeout(() => {
                elements.shareBtnLabel.textContent = 'Copy share link';
            }, 2200);
        }
    }

    /* Editor Dialog */
    function setFormError(message) {
        if (!message) {
            elements.formError.textContent = '';
            elements.formError.hidden = true;
            elements.datetimeInput.removeAttribute('aria-invalid');
            return;
        }
        elements.formError.textContent = message;
        elements.formError.hidden = false;
        elements.datetimeInput.setAttribute('aria-invalid', 'true');
    }

    function openEditor(mode = 'edit') {
        editorMode = mode;
        const active = getActiveEvent();

        if (mode === 'create') {
            elements.editorTitle.textContent = 'New countdown';
            elements.saveEditorBtn.textContent = 'Create countdown';
            elements.headlineInput.value = '';
            const seed = createDefaultEvent();
            elements.datetimeInput.value = toDateTimeLocalValue(seed.targetMs);
            elements.resetDefaultBtn.hidden = true;
            elements.deleteEventBtn.hidden = true;
        } else {
            elements.editorTitle.textContent = 'Set launch date';
            elements.saveEditorBtn.textContent = 'Save date';
            elements.headlineInput.value = active.headline;
            const seedMs =
                active.targetMs > Date.now()
                    ? active.targetMs
                    : createDefaultEvent().targetMs;
            elements.datetimeInput.value = toDateTimeLocalValue(seedMs);
            elements.resetDefaultBtn.hidden = false;
            elements.deleteEventBtn.hidden = state.events.length <= 1;
        }

        setFormError('');
        elements.editorDialog.showModal();
        if (mode === 'create') {
            elements.headlineInput.focus();
        } else {
            elements.datetimeInput.focus();
        }
    }

    function closeEditor() {
        setFormError('');
        elements.editorDialog.close();
    }

    /* Event Listeners */
    elements.openEditorBtn.addEventListener('click', () => openEditor('edit'));
    elements.heroEditBtn.addEventListener('click', () => openEditor('edit'));
    elements.newEventBtn.addEventListener('click', () => openEditor('create'));
    elements.closeEditorBtn.addEventListener('click', closeEditor);
    elements.cancelEditorBtn.addEventListener('click', closeEditor);
    elements.shareLinkBtn.addEventListener('click', copyShareLink);
    elements.themeToggleBtn.addEventListener('click', toggleTheme);
    elements.chimeToggleBtn.addEventListener('click', toggleChime);
    elements.fullscreenToggleBtn.addEventListener('click', toggleFullscreen);
    elements.exitFullscreenBtn.addEventListener('click', exitFullscreen);
    elements.replayCelebrationBtn.addEventListener('click', () => {
        triggerCelebration({ playSound: chimeEnabled });
    });

    elements.timezoneSelect.addEventListener('change', () => {
        const nextTz = elements.timezoneSelect.value;
        selectedTimezone = isValidTimeZone(nextTz) ? nextTz : 'local';
        try {
            window.localStorage.setItem(TIMEZONE_STORAGE_KEY, selectedTimezone);
        } catch {
            // Ignore storage errors
        }
        lastRenderedMetaKey = null;
        syncUrlIfQueryActive();
        tick();
        announce(`Display timezone changed to ${elements.timezoneSelect.selectedOptions[0]?.textContent || selectedTimezone}.`);
    });

    elements.calendarMenuBtn.addEventListener('click', () => {
        const isOpen = !elements.calendarDropdown.hidden;
        setCalendarMenuOpen(!isOpen);
    });

    elements.downloadIcsBtn.addEventListener('click', () => {
        downloadIcsFile(getActiveEvent());
        setCalendarMenuOpen(false);
    });

    elements.googleCalendarLink.addEventListener('click', () => {
        elements.googleCalendarLink.href = buildGoogleCalendarUrl(getActiveEvent());
        setCalendarMenuOpen(false);
    });

    document.addEventListener('click', (event) => {
        if (!elements.calendarDropdown.hidden && !elements.calendarMenuWrap.contains(event.target)) {
            setCalendarMenuOpen(false);
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            if (!elements.calendarDropdown.hidden) {
                setCalendarMenuOpen(false);
                elements.calendarMenuBtn.focus();
            } else if (document.documentElement.classList.contains('is-fullscreen') && !elements.editorDialog.open) {
                exitFullscreen();
            }
        }
    });

    document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && document.documentElement.classList.contains('is-fullscreen')) {
            renderFullscreenState(false);
        }
    });

    elements.editorDialog.addEventListener('click', (event) => {
        if (event.target === elements.editorDialog) {
            closeEditor();
        }
    });

    elements.presetButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const offsetSeconds = Number(button.dataset.offsetSeconds);
            if (!Number.isFinite(offsetSeconds) || offsetSeconds <= 0) return;
            const nextDate = new Date(Date.now() + offsetSeconds * SECOND_MS);
            if (offsetSeconds >= 60) {
                nextDate.setSeconds(0, 0);
            }
            elements.datetimeInput.value = toDateTimeLocalValue(nextDate.getTime());
            setFormError('');
        });
    });

    elements.resetDefaultBtn.addEventListener('click', () => {
        const active = getActiveEvent();
        const fresh = createDefaultEvent();
        active.headline = fresh.headline;
        active.targetMs = fresh.targetMs;
        active.createdMs = fresh.createdMs;
        saveState();
        lastRenderedComplete = null;
        lastRenderedMetaKey = null;
        armedForEventId = null;
        renderEventSwitcher();
        syncUrlIfQueryActive();
        tick();
        closeEditor();
    });

    elements.deleteEventBtn.addEventListener('click', () => {
        if (state.events.length <= 1) return;
        const active = getActiveEvent();
        state.events = state.events.filter((ev) => ev.id !== active.id);
        state.activeId = state.events[0].id;
        saveState();
        resetRenderedDigits();
        lastRenderedComplete = null;
        lastRenderedMetaKey = null;
        armedForEventId = null;
        renderEventSwitcher();
        syncUrlIfQueryActive();
        tick();
        closeEditor();
        announce(`Deleted ${active.headline}.`);
    });

    elements.editorForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const rawDateTime = elements.datetimeInput.value;
        if (!rawDateTime) {
            setFormError('Please select a launch date and time.');
            elements.datetimeInput.focus();
            return;
        }

        const targetMs = new Date(rawDateTime).getTime();
        if (!Number.isFinite(targetMs)) {
            setFormError('That date could not be read. Please choose another date.');
            elements.datetimeInput.focus();
            return;
        }

        const now = Date.now();
        if (targetMs <= now) {
            setFormError('Please choose a date and time in the future.');
            elements.datetimeInput.focus();
            return;
        }

        const nextHeadline = elements.headlineInput.value.trim() || DEFAULT_HEADLINE;

        if (editorMode === 'create') {
            const newEvent = {
                id: generateId(),
                headline: nextHeadline,
                targetMs,
                createdMs: now,
            };
            state.events.unshift(newEvent);
            state.activeId = newEvent.id;
            resetRenderedDigits();
        } else {
            const active = getActiveEvent();
            const targetChanged = Math.abs(active.targetMs - targetMs) >= 1000;
            active.headline = nextHeadline;
            active.targetMs = targetMs;
            if (targetChanged || active.createdMs >= targetMs) {
                active.createdMs = now;
            }
        }

        saveState();
        lastRenderedComplete = null;
        lastRenderedMetaKey = null;
        armedForEventId = state.activeId;
        renderEventSwitcher();
        syncUrlIfQueryActive();
        tick();
        closeEditor();
    });

    elements.datetimeInput.addEventListener('input', () => {
        if (!elements.formError.hidden) {
            setFormError('');
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            tick();
        }
    });

    /* Initial Boot */
    applyTheme(getStoredTheme());
    initTimezoneSelect();
    renderChimeToggle();
    renderEventSwitcher();
    tick();
})();
