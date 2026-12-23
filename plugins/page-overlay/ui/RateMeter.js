.pragma library

var SAMPLE_CAPACITY = 24
var PRIMARY_WINDOW_MS = 1000
var EXTENDED_MACRO_WINDOW_MS = 2000
var MIN_EFFECTIVE_DT_MS = 100
var REPEATER_SILENCE_CUTOFF_MS = 1200
var MACRO_SILENCE_CUTOFF_MS = 2500
var EMA_ALPHA = 0.45

function createTracker() {
    const samples = []
    for (let i = 0; i < SAMPLE_CAPACITY; ++i) samples.push({ atMs: 0, count: 0 })
    return {
        session: null,
        samples: samples,
        head: 0,
        len: 0,
        emaCps: 0,
        lastCount: 0,
        lastEventMs: null,
        sessionTotal: 0
    }
}

function clearWindow(tracker) {
    tracker.head = 0
    tracker.len = 0
    tracker.emaCps = 0
    tracker.lastEventMs = null
}

function resetTracker(tracker) {
    clearWindow(tracker)
    tracker.session = null
    tracker.lastCount = 0
    tracker.sessionTotal = 0
}

function sampleIndex(tracker, offset) {
    return (tracker.head + offset) % SAMPLE_CAPACITY
}

function newestSample(tracker) {
    return tracker.len > 0 ? tracker.samples[sampleIndex(tracker, tracker.len - 1)] : null
}

function pushSample(tracker, atMs, count) {
    if (tracker.len > 0) {
        const lastIdx = sampleIndex(tracker, tracker.len - 1)
        if (tracker.samples[lastIdx].atMs === atMs) {
            tracker.samples[lastIdx].count = count
            return
        }
    }
    if (tracker.len === SAMPLE_CAPACITY) {
        tracker.head = (tracker.head + 1) % SAMPLE_CAPACITY
        tracker.len -= 1
    }
    const nextIdx = sampleIndex(tracker, tracker.len)
    tracker.samples[nextIdx] = { atMs: atMs, count: count }
    tracker.len += 1
}

function evictOlderThan(tracker, minAtMs) {
    while (tracker.len > 1 && tracker.samples[tracker.head].atMs < minAtMs) {
        tracker.head = (tracker.head + 1) % SAMPLE_CAPACITY
        tracker.len -= 1
    }
}

function earliestSince(tracker, minAtMs) {
    for (let offset = 0; offset < tracker.len; ++offset) {
        const sample = tracker.samples[sampleIndex(tracker, offset)]
        if (sample.atMs >= minAtMs) return sample
    }
    return newestSample(tracker)
}

function updateTracker(tracker, atMs, session, count, busy, eligible, allowExtendedWindow, silenceCutoffMs) {
    if (!busy) {
        resetTracker(tracker)
        return
    }
    if (!Number.isFinite(session) || !Number.isFinite(count)) {
        clearWindow(tracker)
        return
    }
    const newest = newestSample(tracker)
    if (tracker.session !== session || count < tracker.lastCount || (newest !== null && atMs < newest.atMs)) {
        clearWindow(tracker)
        tracker.session = session
        tracker.lastCount = count
    }
    tracker.sessionTotal = count

    if (!eligible) {
        clearWindow(tracker)
        tracker.lastCount = count
        return
    }

    if (count > tracker.lastCount || (tracker.len === 0 && count > 0)) {
        tracker.lastEventMs = atMs
    }
    tracker.lastCount = count

    pushSample(tracker, atMs, count)
    evictOlderThan(tracker, Math.max(0, atMs - EXTENDED_MACRO_WINDOW_MS))

    if (tracker.lastEventMs === null || atMs - tracker.lastEventMs > silenceCutoffMs) {
        tracker.emaCps = 0
        return
    }

    let baseline = earliestSince(tracker, Math.max(0, atMs - PRIMARY_WINDOW_MS))
    if (!baseline) {
        tracker.emaCps = 0
        return
    }
    if (allowExtendedWindow && count - baseline.count < 2) {
        const extended = earliestSince(tracker, Math.max(0, atMs - EXTENDED_MACRO_WINDOW_MS))
        if (extended) baseline = extended
    }

    const dtMs = Math.max(0, atMs - baseline.atMs)
    if (dtMs === 0) return
    const delta = Math.max(0, count - baseline.count)
    const effectiveDt = Math.max(MIN_EFFECTIVE_DT_MS, dtMs)
    const rawCps = (delta * 1000) / effectiveDt
    tracker.emaCps = tracker.emaCps < 0.05 ? rawCps : (EMA_ALPHA * rawCps + (1 - EMA_ALPHA) * tracker.emaCps)
    if (tracker.emaCps < 0.05) tracker.emaCps = 0
}

function displayCps(tracker) {
    return tracker.emaCps < 0.05 ? 0 : tracker.emaCps
}

function quantizedSignature(reading) {
    const q = value => Math.round(value * 10)
    return [
        q(reading.totalCps),
        q(reading.keysCps),
        q(reading.macroCps),
        reading.keysSessionActions,
        reading.macroSessionActions,
        reading.lifetimeConfirmedActions
    ].join(":")
}

function createMeter() {
    const meter = {
        keys: createTracker(),
        macros: createTracker(),
        lifetimeConfirmed: 0
    }
    return {
        reset: function() {
            resetTracker(meter.keys)
            resetTracker(meter.macros)
            meter.lifetimeConfirmed = 0
        },
        reading: function() {
            const keysCps = displayCps(meter.keys)
            const macroCps = displayCps(meter.macros)
            return {
                totalCps: keysCps + macroCps,
                keysCps: keysCps,
                macroCps: macroCps,
                keysSessionActions: meter.keys.sessionTotal,
                macroSessionActions: meter.macros.sessionTotal,
                lifetimeConfirmedActions: meter.lifetimeConfirmed
            }
        },
        observe: function(atMs, state) {
            const s = state || ({})
            const before = quantizedSignature(this.reading())
            meter.lifetimeConfirmed = Number(s.confirmedActions || 0)
            const hasFault = typeof s.driverError === "string" && s.driverError.length > 0 && s.driverReady === false
            const blocked = hasFault || s.gameGatePaused === true

            const keysBusy = s.repeatRunning === true
            const keysEligible = !blocked && keysBusy && s.repeatActive === true
            updateTracker(
                meter.keys,
                atMs,
                Number(s.repeatSession || 0),
                Number(s.repeatSessionActions || 0),
                keysBusy,
                keysEligible,
                false,
                REPEATER_SILENCE_CUTOFF_MS
            )

            const macroBusy = s.macroRunning === true
            const macroEligible = !blocked && macroBusy && s.macroActive === true
            updateTracker(
                meter.macros,
                atMs,
                Number(s.macroSession || 0),
                Number(s.macroSessionActions || 0),
                macroBusy,
                macroEligible,
                true,
                MACRO_SILENCE_CUTOFF_MS
            )

            return quantizedSignature(this.reading()) !== before
        }
    }
}

function formatCps(cps) {
    const clean = (!Number.isFinite(cps) || cps < 0.05) ? 0 : cps
    return (clean >= 100 ? clean.toFixed(0) : clean.toFixed(1)) + " 次/s"
}
