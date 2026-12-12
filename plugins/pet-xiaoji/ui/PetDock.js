.pragma library
.import "PetSize.js" as Size

var corners = ["topLeft", "topRight", "bottomLeft", "bottomRight"]

function corner(settings) {
    return corners.indexOf(settings.dockCorner) >= 0 ? settings.dockCorner : "bottomRight"
}

function place(api) {
    if (!api.active || !api.runtime.backgroundRunning) return
    const pet = (api.runtime.windows || []).find(w => w.id === "pet")
    if (!pet || !pet.visible) api.showWindow("pet")
    const opts = Size.windowOptions(Size.surfaceMetrics(Size.widthFor(api.settings.size)))
    opts.resetPosition = true
    opts.screenName = api.settings.dockScreen || ""
    opts.dockCorner = corner(api.settings)
    api.configureWindow("pet", opts)
}
