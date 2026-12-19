pragma ComponentBehavior: Bound
import QtQuick
import "PetAnatomy.js" as Anatomy
import "PetRig.js" as Rig
import "PetDesign.js" as Design

Item {
    id: root
    required property var pose
    required property var design
    required property string action
    required property string plane
    required property var sceneBox
    readonly property var parts: root.design?.layers.filter(part => root.belongsHere(part)) || []
    x: root.pose.originX
    y: root.pose.originY
    scale: root.pose.art.scale
    transformOrigin: Item.TopLeft
    // 手部跟随掌心旋转，其余挂点使用母体坐标，换装不改动原骨骼。
    function pin(anchor) {
        const hand = anchor === "left" ? root.pose.hands.leftHand
            : anchor === "right" ? root.pose.hands.rightHand : null
        if (!hand) {
            const xy = Anatomy.point(50, anchor === "head" ? 22 : anchor === "skin" ? 49 : 59)
            return Rig.point(root.pose, xy[0], xy[1])
        }
        const angle = hand.angle * Math.PI / 180
        return {x: hand.x + Math.cos(angle)*hand.art.palmX - Math.sin(angle)*hand.art.palmY,
                y: hand.y + Math.sin(angle)*hand.art.palmX + Math.cos(angle)*hand.art.palmY}
    }
    // 袖子和掌心由骨骼绘制，默认让衣服和底图留在键盘后方。
    function belongsHere(part) {
        if (part.role === "arm" || part.role === "palm") return false
        const target = part.plane ?? (part.anchor === "skin" || part.role === "cloth" ? "body" : "front")
        return target === root.plane
    }
    // 动作分段可以替换表情帧，常驻层则使用连续时钟。
    function matches(part) {
        if (part.when !== "always") {
            const progress = root.trackProgress(part)
            if (progress < (part.start ?? 0) || (part.end !== undefined && progress >= part.end)) return false
        }
        if (root.pose.clipName && part.when === root.pose.clipName) return !root.pose.privacy
        if (part.when === "touch") return [root.design.touch, "pet", "pamper"].includes(root.action)
        if (part.when === "practice") return ["practice","signature","typing"].includes(root.action)
        return part.when === "always" || part.when === root.action
    }
    // 常驻轨迹按周期循环，绑定动作的轨迹使用整段时间，切换手势不重置。
    function trackProgress(part) {
        if (part.when === "always" || (!root.pose.clipName && ["idle","sleep","typing","practice","rest","waiting"].includes(root.action)))
            return (root.pose.time / (part.period ?? 1)) % 1
        return root.pose.progress
    }
    // 单张图集在本层的显示区间内播完一次。
    function sheetProgress(part) {
        if (!part.sheet || root.pose.privacy) return 0
        if (part.when === "always") return root.trackProgress(part)
        const start = part.start ?? 0
        return Math.max(0, Math.min(1, (root.trackProgress(part) - start) / ((part.end ?? 1) - start)))
    }
    // 只在对应表情可见时隐藏门派自带的五官。
    function hasFeature(role) {
        return !!root.design?.layers.some(p => (p.role === role || p.role === "head") && root.matches(p))
    }
    // 动作专用的五官自动替代同挂点的常驻表情，避免同时绘制两双眼睛。
    function shown(part) {
        if (!root.matches(part)) return false
        if (part.when !== "always" || !["eyes","mouth","head"].includes(part.role)) return true
        return !root.design?.layers.some(p => p.when !== "always" && p.role === part.role && p.anchor === part.anchor && root.matches(p))
    }
    // 每一景共用一块特效画布，只有存在粒子或拖尾时才创建。
    Loader {
        active: root.parts.some(part => part.emitter || part.trail) && !root.pose.privacy && root.pose.time > 0
        sourceComponent: Component {
            PetEffectCanvas { pose: root.pose; layers: decorations; sceneBox: root.sceneBox }
        }
    }
    Repeater {
        id: decorations
        model: root.parts
        Item {
            id: decoration
            required property var modelData
            readonly property var pin: root.pin(decoration.modelData.anchor)
            readonly property bool bitmap: decoration.modelData.asset.includes(":")
            readonly property var part: decoration.modelData
            readonly property bool eyes: part.role === "eyes"
            readonly property real timeline: part.frames || part.emitter || part.trail ? root.trackProgress(part) : 0
            readonly property var frame: part.frames ? Design.sample(part.frames, timeline) : null
            opacity: frame?.opacity ?? 1
            scale: frame?.scale ?? 1
            readonly property real wave: Math.sin(2 * Math.PI * (["always","idle","sleep","typing","practice"].includes(part.when) ? root.pose.time : root.pose.progress) / (part.period || 1))
            visible: root.shown(part)
            transform: [
                Scale {
                    origin.x: decoration.width / 2; origin.y: decoration.height / 2
                    yScale: decoration.eyes ? Math.max(.05, root.pose.eyeOpen)
                        : decoration.part.role === "mouth" ? 1 + root.pose.yawn : 1
                },
                Rotation {
                    origin.x: decoration.width * (decoration.part.pivotX ?? .5)
                    origin.y: decoration.height * (decoration.part.pivotY ?? .5)
                    angle: (decoration.frame?.angle ?? 0) + (decoration.part.rotation || 0) + (decoration.part.swing || 0) * decoration.wave
                }
            ]
            width: decoration.modelData.size * Anatomy.unit
            height: width
            x: decoration.pin.x + (part.x + (frame?.x ?? 0) + wave * (part.moveX || 0)) * Anatomy.unit + (eyes ? root.pose.parts.eyesOpen[1] : 0) - width / 2
            y: decoration.pin.y + (part.y + (frame?.y ?? 0) + wave * (part.moveY || 0)) * Anatomy.unit + (eyes ? root.pose.parts.eyesOpen[2] : 0) - height / 2
            // 仅在换图时上传原始像素，逐帧跟随由场景树变换完成。
            Loader {
                active: decoration.bitmap
                anchors.fill: parent
                sourceComponent: Component {
                    PetPixels {
                        asset: decoration.modelData.asset
                        sheet: decoration.part.sheet ?? null
                        progress: root.sheetProgress(decoration.part)
                    }
                }
            }
            Text {
                anchors.centerIn: parent
                textFormat: Text.PlainText
                text: decoration.bitmap ? "" : decoration.modelData.asset
                color: decoration.modelData.color
                font.pixelSize: Math.round(decoration.width)
            }
        }
    }
}
