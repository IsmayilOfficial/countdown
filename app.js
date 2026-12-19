(() => {
    const STORAGE_KEY = 'countdown_launch_config_v1';
    const DEFAULT_HEADLINE = 'We are opening up soon!';
    const DEFAULT_OFFSET_DAYS = 30;
    const SECOND_MS = 1000;
    const MINUTE_MS = SECOND_MS * 60;
    const HOUR_MS = MINUTE_MS * 60;
    const DAY_MS = HOUR_MS * 24;

    const elements = {
        countdown: document.querySelector('.countdown'),
        kickerStatus: document.getElementById('kicker-status'),
        targetDateShort: document.getElementById('target-date-short'),
        targetDateFull: document.getElementById('target-date-full'),
        targetTimezone: document.getElementById('target-timezone'),
        heroHeading: document.getElementById('hero-heading'),
        heroSubtitle: document.getElementById('hero-subtitle'),
        openEditorBtn: document.getElementById('open-editor-btn'),
        heroEditBtn: document.getElementById('hero-edit-btn'),
        editorDialog: document.getElementById('date-editor'),
        editorForm: document.getElementById('editor-form'),
        closeEditorBtn: document.getElementById('close-editor-btn'),
        cancelEditorBtn: document.getElementById('cancel-editor-btn'),
        resetDefaultBtn: document.getElementById('reset-default-btn'),
        headlineInput: document.getElementById('headline-input'),
        datetimeInput: document.getElementById('datetime-input'),
        formError: document.getElementById('form-error'),
        presetButtons: document.querySelectorAll('[data-offset-minutes]'),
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
    let lastRenderedComplete = null;
    let lastRenderedMetaKey = null;

    function createDefaultTargetDate() {
        const target = new Date(Date.now() + DEFAULT_OFFSET_DAYS * DAY_MS);
        target.setSeconds(0, 0);
        return target.getTime();
    }

    function readConfig() {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (typeof parsed.targetMs !== 'number' || !Number.isFinite(parsed.targetMs)) {
                return null;
            }
            const headline =
                typeof parsed.headline === 'string' && parsed.headline.trim().length > 0
                    ? parsed.headline.trim()
                    : DEFAULT_HEADLINE;
            return { targetMs: parsed.targetMs, headline };
        } catch {
            return null;
        }
    }

    function saveConfig(nextConfig) {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextConfig));
        } catch {
            // Ignore storage quota or privacy-mode errors gracefully
        }
    }

    let config = readConfig();
    if (!config) {
        config = {
            targetMs: createDefaultTargetDate(),
            headline: DEFAULT_HEADLINE,
        };
        saveConfig(config);
    }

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
        return `${year}-${month}-${day}T${hours}:${minutes}`;
    }

    function formatShortDate(timestampMs) {
        return new Intl.DateTimeFormat(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        }).format(new Date(timestampMs));
    }

    function formatFullDate(timestampMs) {
        return new Intl.DateTimeFormat(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
        }).format(new Date(timestampMs));
    }

    function getTimezoneLabel(timestampMs) {
        try {
            const parts = new Intl.DateTimeFormat(undefined, {
                timeZoneName: 'short',
            }).formatToParts(new Date(timestampMs));
            const tzPart = parts.find((part) => part.type === 'timeZoneName');
            return tzPart ? tzPart.value : 'Local time';
        } catch {
            return 'Local time';
        }
    }

    function renderStaticMeta(isComplete) {
        const metaKey = `${config.targetMs}|${config.headline}`;
        if (lastRenderedComplete === isComplete && lastRenderedMetaKey === metaKey) {
            return;
        }
        lastRenderedComplete = isComplete;
        lastRenderedMetaKey = metaKey;

        elements.heroHeading.textContent = config.headline;
        elements.targetDateShort.textContent = formatShortDate(config.targetMs);
        elements.targetDateFull.textContent = formatFullDate(config.targetMs);
        elements.targetTimezone.textContent = getTimezoneLabel(config.targetMs);
        elements.countdown.classList.toggle('is-complete', isComplete);

        if (isComplete) {
            elements.kickerStatus.textContent = 'Target reached';
            elements.heroSubtitle.textContent =
                'The scheduled launch date has arrived. Choose a new future date whenever you are ready.';
        } else {
            elements.kickerStatus.textContent = 'Launching soon';
            elements.heroSubtitle.textContent =
                'A quiet countdown to opening day. Adjust the target date anytime and your schedule stays saved in this browser.';
        }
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

        // First render or length change (e.g. 99 -> 100 days): render cleanly with no jitter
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

            // Clear any leftover exiting nodes before starting a fresh transition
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
        const now = Date.now();
        const gap = config.targetMs - now;
        const isComplete = gap <= 0;

        if (isComplete) {
            updateUnitDigits('days', '00');
            updateUnitDigits('hours', '00');
            updateUnitDigits('minutes', '00');
            updateUnitDigits('seconds', '00');
            renderStaticMeta(true);
            stopTimer();
            return;
        }

        const days = Math.floor(gap / DAY_MS);
        const hours = Math.floor((gap % DAY_MS) / HOUR_MS);
        const minutes = Math.floor((gap % HOUR_MS) / MINUTE_MS);
        const seconds = Math.floor((gap % MINUTE_MS) / SECOND_MS);

        updateUnitDigits('days', padTwo(days));
        updateUnitDigits('hours', padTwo(hours));
        updateUnitDigits('minutes', padTwo(minutes));
        updateUnitDigits('seconds', padTwo(seconds));
        renderStaticMeta(false);

        // Align next tick closely to the next whole second boundary for crisp rhythm
        const remainder = gap % SECOND_MS;
        const delay = remainder > 20 ? remainder + 12 : SECOND_MS;
        stopTimer();
        timerId = window.setTimeout(tick, delay);
    }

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

    function openEditor() {
        elements.headlineInput.value = config.headline;
        const seedMs = config.targetMs > Date.now() ? config.targetMs : createDefaultTargetDate();
        elements.datetimeInput.value = toDateTimeLocalValue(seedMs);
        setFormError('');
        elements.editorDialog.showModal();
        elements.datetimeInput.focus();
    }

    function closeEditor() {
        setFormError('');
        elements.editorDialog.close();
    }

    elements.openEditorBtn.addEventListener('click', openEditor);
    elements.heroEditBtn.addEventListener('click', openEditor);
    elements.closeEditorBtn.addEventListener('click', closeEditor);
    elements.cancelEditorBtn.addEventListener('click', closeEditor);

    // Close dialog when clicking on the backdrop area outside the form box
    elements.editorDialog.addEventListener('click', (event) => {
        if (event.target === elements.editorDialog) {
            closeEditor();
        }
    });

    elements.presetButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const offsetMinutes = Number(button.dataset.offsetMinutes);
            if (!Number.isFinite(offsetMinutes) || offsetMinutes <= 0) return;
            const nextDate = new Date(Date.now() + offsetMinutes * MINUTE_MS);
            nextDate.setSeconds(0, 0);
            elements.datetimeInput.value = toDateTimeLocalValue(nextDate.getTime());
            setFormError('');
        });
    });

    elements.resetDefaultBtn.addEventListener('click', () => {
        config = {
            targetMs: createDefaultTargetDate(),
            headline: DEFAULT_HEADLINE,
        };
        saveConfig(config);
        tick();
        closeEditor();
    });

    elements.editorForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const rawDateTime = elements.datetimeInput.value;
        if (!rawDateTime) {
            setFormError('Please select a launch date and time.');
            elements.datetimeInput.focus();
            return;
        }

        const parsedDate = new Date(rawDateTime);
        const targetMs = parsedDate.getTime();
        if (!Number.isFinite(targetMs)) {
            setFormError('That date could not be read. Please choose another date.');
            elements.datetimeInput.focus();
            return;
        }

        if (targetMs <= Date.now()) {
            setFormError('Please choose a date and time in the future.');
            elements.datetimeInput.focus();
            return;
        }

        const nextHeadline = elements.headlineInput.value.trim() || DEFAULT_HEADLINE;
        config = { targetMs, headline: nextHeadline };
        saveConfig(config);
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

    // Synchronous initial render so there is no blank or "Time" flash
    tick();
})();
