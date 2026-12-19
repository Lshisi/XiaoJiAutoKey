pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes

Item {
    id: root
    required property var hand
    required property var art
    // 前后两层共用同一显示策略，隐藏手臂时仍保留手部挂点的运动。
    readonly property bool handVisible: root.art.handMode !== "hidden"
        && (root.art.handMode !== "typing" || root.hand.typing)
    visible: root.handVisible
    property bool showArm: root.art.handMode !== "typing" && root.art.handMode !== "hidden"
    property bool showPalm: true
    readonly property var sleeve: root.art[root.hand.anchor + "arm"]
    readonly property var glove: root.art[root.hand.anchor + "palm"]
    readonly property bool defaultArm: root.showArm && !root.sleeve
    // 袖口素材从左向右铺满肩到掌心，前景复制层只显示掌心。
    Loader {
        active: root.showArm && !!root.sleeve
        visible: root.geom.hasArm
        transformOrigin: Item.TopLeft
        rotation: Math.atan2(root.geom.palmY, root.geom.palmX) * 180 / Math.PI
        sourceComponent: Component {
            Item {
                PetPixels {
                    asset: root.sleeve?.asset || "1:1:00000000"
                    stretch: true
                    x: (root.sleeve?.x || 0) * root.art.unit
                    y: (root.sleeve?.y || 0) * root.art.unit - height / 2
                    width: Math.hypot(root.geom.palmX, root.geom.palmY)
                    height: (root.sleeve?.size || 1) * root.art.unit
                }
            }
        }
    }
    readonly property var geom: root.hand.art
    readonly property var colors: root.art.chubbyArm.colors
    readonly property var blobSprite: root.hand.art.blob
    readonly property var palmSprite: root.hand.art.palm
    readonly property bool ready: true
    readonly property bool failed: false
    x: root.hand.x; y: root.hand.y
    z: root.hand.behind ? -1 : root.hand.front ? 1 : 0
    rotation: root.hand.angle
    transformOrigin: Item.TopLeft
    Accessible.ignored: true

    // 先绘制一段式手臂和掌心轮廓，再用内部的色块连接手腕。
    Repeater {
        model: root.defaultArm ? root.geom.edges.length : 0
        Shape {
            id: edgeShape
            required property int index
            visible: root.geom.hasArm
            x: root.geom.edges[edgeShape.index][0]
            y: root.geom.edges[edgeShape.index][1]
            width: 1; height: 1
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeWidth: -1
                fillColor: root.colors.ink
                PathSvg { path: root.blobSprite.edge }
            }
        }
    }
    Shape {
        visible: root.defaultArm && root.showPalm && !root.glove
        x: root.geom.palmX
        y: root.geom.palmY
        width: 1; height: 1
        transform: Scale { xScale: root.geom.palmSx; yScale: root.geom.palmSy }
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.ink
            PathSvg { path: root.palmSprite.ink }
        }
    }
    // Pass 2: Arm interior fill & shading (bridges shoulder root and fuses wrist cleanly)
    Item {
        visible: root.defaultArm && root.geom.hasArm
        Repeater {
            model: root.defaultArm ? root.geom.joints.length : 0
            Shape {
                id: armBaseShape
                required property int index
                x: root.geom.joints[armBaseShape.index][0]
                y: root.geom.joints[armBaseShape.index][1]
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.armBase
                    PathSvg { path: root.blobSprite.base }
                }
            }
        }
        Repeater {
            model: root.defaultArm ? root.geom.joints.length : 0
            Shape {
                id: armLightShape
                required property int index
                visible: armLightShape.index > 0
                x: root.geom.joints[armLightShape.index][0] + root.geom.lightOffset[0]
                y: root.geom.joints[armLightShape.index][1] + root.geom.lightOffset[1]
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.armLight
                    PathSvg { path: root.blobSprite.pip }
                }
            }
        }
        Repeater {
            model: root.defaultArm ? root.geom.joints.length : 0
            Shape {
                id: armShadeShape
                required property int index
                visible: armShadeShape.index > 0
                x: root.geom.joints[armShadeShape.index][0] - root.geom.lightOffset[0]
                y: root.geom.joints[armShadeShape.index][1] - root.geom.lightOffset[1]
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.armShade
                    PathSvg { path: root.blobSprite.pip }
                }
            }
        }
    }
    // 持物在前臂上方、圆掌下方。以握点为轴保持像素锐度，支持变体图切换、轻微景深缩放与淡出。
    // 持物期间保持已加载节点，仅通过 visible 切换前后掌层，避免招式越过衣领时反复创建销毁子树。
    readonly property var grasp: root.hand.grasp ?? null
    Loader {
        active: !!root.grasp
        visible: root.showPalm
        x: root.geom.palmX
        y: root.geom.palmY
        transformOrigin: Item.TopLeft
        rotation: root.grasp ? root.grasp.angle - root.hand.angle : 0
        scale: root.grasp ? root.grasp.scale : 1
        opacity: root.grasp && root.grasp.opacity !== undefined ? root.grasp.opacity : 1
        sourceComponent: Component {
            Item {
                transform: Scale {
                    xScale: root.grasp?.lengthScale ?? 1
                    yScale: (root.grasp?.widthScale ?? 1) * (root.grasp?.mirror ?? 1)
                }
                PetLayer {
                    art: root.art
                    asynchronous: false
                    part: root.grasp ? root.grasp.part : "body"
                    x: root.grasp ? -root.grasp.grip[0] * root.art.unit : 0
                    y: root.grasp ? -root.grasp.grip[1] * root.art.unit : 0
                }
            }
        }
    }
    Loader {
        active: !!root.glove
        visible: root.showPalm
        width: (root.glove?.size || 1) * root.art.unit
        height: width
        x: root.geom.palmX + (root.glove?.x || 0) * root.art.unit - width / 2
        y: root.geom.palmY + (root.glove?.y || 0) * root.art.unit - height / 2
        sourceComponent: Component { PetPixels { asset: root.glove?.asset || "1:1:00000000" } }
    }
    // 补回握住道具的掌心轮廓，空手仍沿用底层描边。
    Shape {
        visible: root.showPalm && !root.glove
        x: root.geom.palmX
        y: root.geom.palmY
        width: 1; height: 1
        transform: Scale { xScale: root.geom.palmSx; yScale: root.geom.palmSy }
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: -1
            fillColor: (root.grasp || !root.defaultArm) ? root.colors.ink : "transparent"
            PathSvg { path: (root.grasp || !root.defaultArm) ? root.palmSprite.ink : "" }
        }
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.palmBase
            PathSvg { path: root.palmSprite.base }
        }
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.palmLight
            PathSvg { path: root.palmSprite.light }
        }
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.palmShade
            PathSvg { path: root.palmSprite.shade }
        }
    }
    // 拇指贴着握点随道具转动，松手或御剑时不画。
    Loader {
        active: !!root.grasp && !root.glove
        visible: root.showPalm
        x: root.geom.palmX
        y: root.geom.palmY
        scale: root.art.unit
        rotation: root.grasp ? root.grasp.shaft - root.hand.angle - 90 : 0
        transformOrigin: Item.TopLeft
        sourceComponent: Component {
            Shape {
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.palmShade
                    PathSvg { path: "M-4 -1H-3V0H1V-2H2V1H1V2H-3V1H-4Z" }
                }
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.ink
                    PathSvg { path: "M-3 1H1V0H2V1H1V2H-3Z" }
                }
            }
        }
    }
}
