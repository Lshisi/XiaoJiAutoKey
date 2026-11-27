import QtQuick

QtObject {
    id: root
    property string requestedId: "cangjian"
    readonly property var available: [
        { id: "cangjian", name: qsTr("藏剑"), source: Qt.resolvedUrl("../skins/cangjian/atlas.png"),
            columns: 4, rows: 6, frameWidth: 256, frameHeight: 256, groundY: 242,
            sheets: {
                practice: { source: Qt.resolvedUrl("../skins/cangjian/practice-pixel.png"),
                    columns: 6, rows: 4, frameWidth: 256, frameHeight: 256, offsetX: -5,
                    footlines: [232,232,232,232,232,232, 232,232,232,231,229,229,
                                228,228,230,230,230,230, 231,232,232,232,232,232] },
                ambient: { source: Qt.resolvedUrl("../skins/cangjian/ambient-pixel.png"),
                    columns: 4, rows: 6, frameWidth: 256, frameHeight: 256,
                    footlines: [241,241,241,241, 240,240,240,240, 236,238,238,240,
                                241,241,240,241, 212,212,212,224, 238,236,239,241] }
            },
            actions: {
                "idle": { "loopFrom": 0, "frames": [
                    { "row": 0, "column": 0, "duration": 3600 },
                    { "row": 0, "column": 1, "duration": 90 },
                    { "row": 0, "column": 2, "duration": 110 },
                    { "row": 0, "column": 3, "duration": 90 }
                ] },
                "pet": { "loopFrom": -1, "frames": [
                    { "row": 1, "column": 0, "duration": 160 },
                    { "row": 1, "column": 1, "duration": 220 },
                    { "row": 1, "column": 2, "duration": 220 },
                    { "row": 1, "column": 3, "duration": 280 }
                ] },
                "drag": { "loopFrom": 0, "frames": [
                    { "row": 2, "column": 0, "duration": 240 },
                    { "row": 2, "column": 1, "duration": 240 }
                ] },
                "land": { "loopFrom": -1, "frames": [
                    { "row": 2, "column": 2, "duration": 140 },
                    { "row": 2, "column": 3, "duration": 220 }
                ] },
                "sleep": { "loopFrom": 0, "frames": [
                    { "row": 3, "column": 0, "duration": 750 },
                    { "row": 3, "column": 1, "duration": 850 },
                    { "row": 3, "column": 2, "duration": 800 },
                    { "row": 3, "column": 3, "duration": 850 }
                ] },
                "practice": { "sheet": "practice", "loopFrom": 0, "frames": [
                    { "row": 0, "column": 0, "duration": 80 },
                    { "row": 0, "column": 1, "duration": 65 },
                    { "row": 0, "column": 2, "duration": 55 },
                    { "row": 0, "column": 3, "duration": 50 },
                    { "row": 0, "column": 4, "duration": 45 },
                    { "row": 0, "column": 5, "duration": 45 },
                    { "row": 1, "column": 0, "duration": 45 },
                    { "row": 1, "column": 1, "duration": 45 },
                    { "row": 1, "column": 2, "duration": 40 },
                    { "row": 1, "column": 3, "duration": 40 },
                    { "row": 1, "column": 4, "duration": 35 },
                    { "row": 1, "column": 5, "duration": 35 },
                    { "row": 2, "column": 0, "duration": 35 },
                    { "row": 2, "column": 1, "duration": 35 },
                    { "row": 2, "column": 2, "duration": 40 },
                    { "row": 2, "column": 3, "duration": 45 },
                    { "row": 2, "column": 4, "duration": 50 },
                    { "row": 2, "column": 5, "duration": 55 },
                    { "row": 3, "column": 0, "duration": 55 },
                    { "row": 3, "column": 1, "duration": 60 },
                    { "row": 3, "column": 2, "duration": 65 },
                    { "row": 3, "column": 3, "duration": 70 },
                    { "row": 3, "column": 4, "duration": 75 },
                    { "row": 3, "column": 5, "duration": 90 }
                ] },
                "rest": { "sheet": "practice", "loopFrom": -1, "frames": [
                    { "row": 0, "column": 0, "duration": 1000 }
                ] },
                "finish": { "loopFrom": -1, "frames": [
                    { "row": 5, "column": 0, "duration": 160 },
                    { "row": 5, "column": 1, "duration": 150 },
                    { "row": 5, "column": 2, "duration": 220 },
                    { "row": 5, "column": 3, "duration": 300 }
                ] },
                "look": { "sheet": "ambient", "loopFrom": -1, "frames": [
                    { "row": 0, "column": 0, "duration": 200 },
                    { "row": 0, "column": 1, "duration": 160 },
                    { "row": 0, "column": 2, "duration": 180 },
                    { "row": 0, "column": 3, "duration": 240 },
                    { "row": 1, "column": 0, "duration": 160 },
                    { "row": 1, "column": 1, "duration": 180 },
                    { "row": 1, "column": 2, "duration": 200 },
                    { "row": 1, "column": 3, "duration": 220 }
                ] },
                "stretch": { "sheet": "ambient", "loopFrom": -1, "frames": [
                    { "row": 2, "column": 0, "duration": 200 },
                    { "row": 2, "column": 1, "duration": 260 },
                    { "row": 2, "column": 2, "duration": 650 },
                    { "row": 2, "column": 3, "duration": 300 }
                ] },
                "yawn": { "sheet": "ambient", "loopFrom": -1, "frames": [
                    { "row": 3, "column": 0, "duration": 260 },
                    { "row": 3, "column": 1, "duration": 300 },
                    { "row": 3, "column": 2, "duration": 650 },
                    { "row": 3, "column": 3, "duration": 300 }
                ] },
                "wake": { "sheet": "ambient", "loopFrom": -1, "frames": [
                    { "row": 4, "column": 0, "duration": 120 },
                    { "row": 4, "column": 1, "duration": 120 },
                    { "row": 4, "column": 2, "duration": 140 },
                    { "row": 4, "column": 3, "duration": 140 },
                    { "row": 5, "column": 0, "duration": 160 },
                    { "row": 5, "column": 1, "duration": 220 },
                    { "row": 5, "column": 2, "duration": 140 },
                    { "row": 5, "column": 3, "duration": 160 }
                ] }
            } }
    ]
    readonly property var current: {
        for (let i = 0; i < root.available.length; ++i)
            if (root.available[i].id === root.requestedId) return root.available[i]
        return root.available[0]
    }
    readonly property bool fallback: root.current.id !== root.requestedId
    readonly property var clips: {
        const art = root.current.actions
        return Object.assign({}, art, {
            sword: Object.assign({}, art.practice, { loopFrom: -1 }),
            blink: { loopFrom: -1, still: 1, frames: art.idle.frames.slice(1) },
            listen: { sheet: "ambient", loopFrom: -1, still: 3, posed: true, frames: [
                { row: 0, column: 0, duration: 140 },
                { row: 0, column: 1, duration: 170, tilt: -2 },
                { row: 0, column: 2, duration: 100, tilt: -5 },
                { row: 0, column: 3, duration: 480, tilt: -6 },
                { row: 0, column: 2, duration: 200, tilt: -6 },
                { row: 0, column: 1, duration: 150, tilt: -2 },
                { row: 0, column: 0, duration: 90 }
            ] },
            ruffle: { sheet: "ambient", loopFrom: -1, still: 3, posed: true, frames: [
                { row: 2, column: 3, duration: 130 },
                { row: 2, column: 0, duration: 95, squash: 0.035 },
                { row: 2, column: 1, duration: 70, tilt: -3 },
                { row: 2, column: 2, duration: 85, tilt: 3.5 },
                { row: 5, column: 1, duration: 85, tilt: -2.5 },
                { row: 2, column: 2, duration: 105, tilt: 1.5 },
                { row: 2, column: 1, duration: 160, squash: 0.015 },
                { row: 2, column: 3, duration: 100 }
            ] },
            hop: { loopFrom: -1, still: 2, posed: true, frames: [
                { row: 0, column: 0, duration: 140 },
                { row: 0, column: 1, duration: 85, squash: 0.055 },
                { row: 1, column: 1, duration: 250, arc: 18 },
                { row: 0, column: 1, duration: 85 },
                { row: 0, column: 2, duration: 145, squash: 0.045 },
                { row: 0, column: 0, duration: 90 }
            ] }
        })
    }
}
