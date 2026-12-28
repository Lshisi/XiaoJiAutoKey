import QtQuick

ListModel {
    id: rows
    dynamicRoles: true
    property var sourceRows: []
    property var mirror: []
    property string contextKey: ""
    property string loadedContextKey: ""
    property bool initialized: false
    property bool replacing: false
    signal contextReset()
    onSourceRowsChanged: Qt.callLater(rows.synchronize)
    onContextKeyChanged: Qt.callLater(rows.synchronize)
    Component.onCompleted: Qt.callLater(rows.synchronize)

    function keyFor(entry) {
        if (entry.id !== undefined)
            return "row:" + entry.id
        return "row:" + JSON.stringify([entry.keyText, entry.delay, entry.positionHint])
    }

    function rowFor(entry) {
        return { rowKey: keyFor(entry), snapshot: JSON.stringify(entry), rowData: entry }
    }

    function rowIdAt(index) {
        if (index >= 0 && index < mirror.length && mirror[index].rowData)
            return mirror[index].rowData.id
        return index >= 0 && index < count ? get(index).rowData.id : undefined
    }

    function synchronize() {
        const incoming = sourceRows || []
        if (!initialized || loadedContextKey !== contextKey) {
            replacing = true
            clear()
            const nextMirror = new Array(incoming.length)
            for (let i = 0; i < incoming.length; ++i) {
                const row = rowFor(incoming[i])
                nextMirror[i] = row
                append(row)
            }
            mirror = nextMirror
            loadedContextKey = contextKey
            initialized = true
            replacing = false
            contextReset()
            return
        }

        const currentMirror = mirror.length === count ? mirror.slice() : []
        if (currentMirror.length !== count) {
            for (let i = 0; i < count; ++i) {
                const item = get(i)
                currentMirror.push({ rowKey: item.rowKey, snapshot: item.snapshot, rowData: item.rowData })
            }
        }

        const remaining = Object.create(null)
        for (let i = 0; i < incoming.length; ++i) {
            const key = keyFor(incoming[i])
            remaining[key] = (remaining[key] || 0) + 1
        }
        for (let i = currentMirror.length - 1; i >= 0; --i) {
            const key = currentMirror[i].rowKey
            if (remaining[key]) {
                --remaining[key]
            } else {
                currentMirror.splice(i, 1)
                remove(i)
            }
        }
        for (let i = 0; i < incoming.length; ++i) {
            const next = rowFor(incoming[i])
            let found = i
            while (found < currentMirror.length && currentMirror[found].rowKey !== next.rowKey)
                ++found
            if (found === currentMirror.length) {
                currentMirror.splice(i, 0, next)
                insert(i, next)
            } else {
                if (found !== i) {
                    const moved = currentMirror.splice(found, 1)[0]
                    currentMirror.splice(i, 0, moved)
                    move(found, i, 1)
                }
                if (currentMirror[i].snapshot !== next.snapshot) {
                    currentMirror[i] = next
                    setProperty(i, "rowData", incoming[i])
                    setProperty(i, "snapshot", next.snapshot)
                }
            }
        }
        mirror = currentMirror
    }
}
