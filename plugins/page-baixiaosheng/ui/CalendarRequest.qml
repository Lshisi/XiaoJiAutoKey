import QtQuick

QtObject {
    id: root
    property var pending: null
    property bool busy: false
    property bool jx3Envelope: true
    signal received(var detail)
    signal failed()
    readonly property Timer deadline: Timer {
        interval: 15000
        onTriggered: { root.cancel(); root.failed() }
    }
    function cancel() {
        deadline.stop()
        const previous = pending
        pending = null
        busy = false
        if (previous) previous.abort()
    }
    function load(url) {
        cancel()
        const request = new XMLHttpRequest()
        pending = request
        busy = true
        request.onreadystatechange = function() {
            if (request.readyState !== XMLHttpRequest.DONE || root.pending !== request) return
            root.deadline.stop()
            root.pending = null
            root.busy = false
            if (request.status !== 200 || request.responseText.length > 2 * 1024 * 1024) { root.failed(); return }
            let response
            try {
                response = JSON.parse(request.responseText)
            } catch (error) {
                root.failed()
                return
            }
            if (!response || (root.jx3Envelope && (response.status !== 200 || !response.detail))) { root.failed(); return }
            root.received(root.jx3Envelope ? response.detail : response)
        }
        try {
            request.open("GET", url, true)
            deadline.restart()
            request.send()
        } catch (error) {
            cancel()
            failed()
        }
    }
    Component.onDestruction: cancel()
}
