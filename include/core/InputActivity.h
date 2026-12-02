#pragma once

#include "AppTypes.h"
#include <array>
#include <atomic>
#include <cstdint>
#include <vector>

struct InputActivityKey {
    std::uint32_t code;
    bool mouse;
    bool physicalDown;
    bool outputDown;
    unsigned physicalHits;
    unsigned outputHits;
};

// Read-only visual feedback. Producers never call Qt or wait for the UI.
class InputActivity {
public:
    void SetEnabled(bool enabled) noexcept {
        enabled_.store(false, std::memory_order_relaxed);
        for (auto& key : keys_) {
            key.physicalHits.store(0, std::memory_order_relaxed);
            key.outputHits.store(0, std::memory_order_relaxed);
        }
        physicalWheel_.store(0, std::memory_order_relaxed);
        outputWheel_.store(0, std::memory_order_relaxed);
        physicalActivity_.store(false, std::memory_order_relaxed);
        outputActivity_.store(false, std::memory_order_relaxed);
        pointerMoved_.store(false, std::memory_order_relaxed);
        enabled_.store(enabled, std::memory_order_relaxed);
        keyRevision_.fetch_add(1, std::memory_order_release);
    }

    void SetPrivacy(bool privacy) noexcept {
        if (privacy_.exchange(privacy, std::memory_order_relaxed) != privacy)
            keyRevision_.fetch_add(1, std::memory_order_release);
    }
    [[nodiscard]] bool Privacy() const noexcept { return privacy_.load(std::memory_order_relaxed); }
    [[nodiscard]] std::uint64_t KeyRevision() const noexcept { return keyRevision_.load(std::memory_order_acquire); }

    void NotePhysical(const KeyDescriptor& key, bool pressed) noexcept {
        if (!ValidKey(key)) return;
        auto& state = keys_[Index(key)];
        const bool changed = state.physical.exchange(pressed, std::memory_order_relaxed) != pressed;
        const bool enabled = enabled_.load(std::memory_order_relaxed);
        if (enabled && pressed) physicalActivity_.store(true, std::memory_order_relaxed);
        if (changed) {
            if (enabled && pressed && !Privacy()) state.physicalHits.fetch_add(1, std::memory_order_relaxed);
            keyRevision_.fetch_add(1, std::memory_order_release);
        }
    }

    void NoteOutput(const KeyDescriptor& key, bool pressed, InputSource source) noexcept {
        if (source != InputSource::Repeater && source != InputSource::Macro) return;
        if (!ValidKey(key)) return;
        const bool enabled = enabled_.load(std::memory_order_relaxed);
        if (enabled && pressed) outputActivity_.store(true, std::memory_order_relaxed);
        auto& state = keys_[Index(key)];
        const auto bit = 1u << static_cast<unsigned>(source);
        const auto previous = pressed ? state.outputs.fetch_or(bit, std::memory_order_relaxed)
                                      : state.outputs.fetch_and(~bit, std::memory_order_relaxed);
        const bool wasPressed = (previous & bit) != 0;
        if (pressed != wasPressed) {
            if (enabled && pressed && !Privacy()) state.outputHits.fetch_add(1, std::memory_order_relaxed);
            keyRevision_.fetch_add(1, std::memory_order_release);
        }
    }

    void NoteWheel(int delta, InputSource source = InputSource::Physical) noexcept {
        if (source != InputSource::Physical && source != InputSource::Repeater && source != InputSource::Macro) return;
        if (enabled_.load(std::memory_order_relaxed) && !Privacy())
            (source == InputSource::Physical ? physicalWheel_ : outputWheel_).fetch_add(delta, std::memory_order_relaxed);
    }

    void NotePointer(InputSource source) noexcept {
        if (enabled_.load(std::memory_order_relaxed) && !Privacy()
            && (source == InputSource::Repeater || source == InputSource::Macro)) {
            pointerMoved_.store(true, std::memory_order_relaxed);
            outputActivity_.store(true, std::memory_order_relaxed);
        }
    }

    void ResetOutput() noexcept {
        for (auto& key : keys_) key.outputs.store(0, std::memory_order_relaxed);
        keyRevision_.fetch_add(1, std::memory_order_release);
    }

    void ResetPhysical() noexcept {
        for (auto& key : keys_) {
            key.physical.store(false, std::memory_order_relaxed);
            key.physicalHits.store(0, std::memory_order_relaxed);
        }
        physicalActivity_.store(false, std::memory_order_relaxed);
        keyRevision_.fetch_add(1, std::memory_order_release);
    }

    std::vector<InputActivityKey> TakeFrame() {
        std::vector<InputActivityKey> frame;
        const bool privacy = Privacy();
        for (std::size_t i = 0; i < keys_.size(); ++i) {
            auto& key = keys_[i];
            const auto physicalHits = TakeHits(key.physicalHits);
            const auto outputHits = TakeHits(key.outputHits);
            if (privacy) continue;
            const bool physical = key.physical.load(std::memory_order_relaxed);
            const bool output = key.outputs.load(std::memory_order_relaxed) != 0;
            if (physical || output || physicalHits || outputHits)
                frame.push_back({static_cast<std::uint32_t>(i % kCodes), i >= kCodes,
                    physical, output, physicalHits, outputHits});
        }
        return frame;
    }

    int TakePhysicalWheel() noexcept { return physicalWheel_.exchange(0, std::memory_order_relaxed); }
    int TakeOutputWheel() noexcept { return outputWheel_.exchange(0, std::memory_order_relaxed); }
    bool TakePhysicalActivity() noexcept { return physicalActivity_.exchange(false, std::memory_order_relaxed); }
    bool TakeOutputActivity() noexcept { return outputActivity_.exchange(false, std::memory_order_relaxed); }
    bool TakePointerMoved() noexcept { return pointerMoved_.exchange(false, std::memory_order_relaxed); }

private:
    static constexpr std::size_t kCodes = 512;
    static unsigned TakeHits(std::atomic<unsigned>& hits) noexcept {
        return hits.load(std::memory_order_relaxed) ? hits.exchange(0, std::memory_order_relaxed) : 0;
    }
    struct KeyState {
        std::atomic<bool> physical{false};
        std::atomic<unsigned> outputs{0};
        std::atomic<unsigned> physicalHits{0};
        std::atomic<unsigned> outputHits{0};
    };
    [[nodiscard]] static bool ValidKey(const KeyDescriptor& key) noexcept {
        return key.code > 0 && key.code < kCodes;
    }
    static std::size_t Index(const KeyDescriptor& key) noexcept {
        return key.code + (key.device == InputDevice::Mouse ? kCodes : 0);
    }
    std::array<KeyState, kCodes * 2> keys_;
    std::atomic<std::uint64_t> keyRevision_{0};
    std::atomic<bool> enabled_{false};
    std::atomic<bool> privacy_{true};
    std::atomic<int> physicalWheel_{0};
    std::atomic<int> outputWheel_{0};
    std::atomic<bool> physicalActivity_{false};
    std::atomic<bool> outputActivity_{false};
    std::atomic<bool> pointerMoved_{false};
};
