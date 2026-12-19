.pragma library

var corners = ["topLeft", "topRight", "bottomLeft", "bottomRight"]

function corner(settings) {
    return corners.indexOf(settings.dockCorner) >= 0 ? settings.dockCorner : "bottomRight"
}

// 停靠只改变位置，当前角色的动态尺寸由桌宠窗口维护。
function place(api) {
    if (!api.active || !api.runtime.backgroundRunning) return
    const pet = (api.runtime.windows || []).find(w => w.id === "pet")
    if (!pet || !pet.visible) api.showWindow("pet")
    const opts = {}
    opts.resetPosition = true
    opts.screenName = api.settings.dockScreen || ""
    opts.dockCorner = corner(api.settings)
    api.configureWindow("pet", opts)
}
