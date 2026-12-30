import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

ComboBox {
    id: control
    CrispyControlFeedback { targetControl: control }
    implicitHeight: Theme.buttonHeight
    implicitWidth: 160
    leftPadding: 10
    rightPadding: 28
    font.family: Theme.fontFamily
    font.pixelSize: Theme.bodyFontSize
    font.weight: Theme.bodyWeight
    font.hintingPreference: Theme.fontHintingPreference
    hoverEnabled: true
    contentItem: Text {
        text: control.displayText
        textFormat: Text.PlainText
        font: control.font
        renderType: Theme.textRenderType
        renderTypeQuality: Theme.textRenderQuality
        color: control.enabled ? Theme.bodyText : Theme.muted
        verticalAlignment: Text.AlignVCenter
        elide: Text.ElideRight
    }
    indicator: QuietIcon {
        x: control.width - width - 10
        y: Math.round((control.height - height) / 2)
        name: "chevron-down"
        pixelSize: Theme.smallIconGlyphSize
        color: !control.enabled ? Theme.muted : (control.hovered || control.popup.visible ? Theme.bodyText : Theme.muted)
        rotation: control.popup.visible ? 180 : 0
        Behavior on rotation {
            enabled: Theme.motionEnabled && control.visible
            RotationAnimator { duration: Theme.toggleDuration; easing.type: Easing.OutCubic }
        }
    }
    background: Rectangle {
        radius: Theme.inputRadius
        color: !control.enabled ? Qt.alpha(Theme.field, 0.55)
            : control.down ? Theme.accentSoft
            : control.popup.visible ? Theme.inputFocusFill
            : control.hovered ? (Theme.dark ? Qt.lighter(Theme.field, 1.12) : Qt.darker(Theme.field, 1.03))
            : Theme.field
        border.color: (control.visualFocus || control.popup.visible) ? Theme.accent : Theme.border
        border.width: control.visualFocus ? 2 : (control.popup.visible ? 1 : 0)
    }
    delegate: ItemDelegate {
        id: optionDelegate
        CrispyControlFeedback { targetControl: optionDelegate }
        required property int index
        readonly property bool isSelected: control.currentIndex === index
        width: ListView.view ? ListView.view.width : control.width - 10
        implicitHeight: Math.max(30, optionText.implicitHeight + 10)
        leftPadding: 9
        rightPadding: 9
        text: control.textAt(index)
        highlighted: control.highlightedIndex === index
        hoverEnabled: true
        font: control.font
        contentItem: Text {
            id: optionText
            text: optionDelegate.text
            textFormat: Text.PlainText
            color: optionDelegate.isSelected ? Theme.accent : Theme.bodyText
            font.family: control.font.family
            font.pixelSize: control.font.pixelSize
            font.weight: optionDelegate.isSelected ? Theme.headingWeight : Theme.bodyWeight
            font.hintingPreference: control.font.hintingPreference
            renderType: Theme.textRenderType
            renderTypeQuality: Theme.textRenderQuality
            elide: Text.ElideRight
            verticalAlignment: Text.AlignVCenter
        }
        background: Rectangle {
            radius: Math.max(5, Theme.buttonRadius - 2)
            color: optionDelegate.down ? Theme.accentSoft
                : optionDelegate.isSelected ? Theme.accentSoft
                : (optionDelegate.highlighted || optionDelegate.hovered) ? Theme.accentSubtle : "transparent"
        }
    }
    popup: Popup {
        y: control.height + 4
        width: control.width
        height: Math.min(contentItem.implicitHeight + topPadding + bottomPadding, 300)
        margins: 8
        padding: 5
        enter: Transition {
            enabled: Theme.motionEnabled
            OpacityAnimator { from: 0.8; to: 1; duration: Theme.popupEnterDuration; easing.type: Easing.OutCubic }
        }
        exit: Transition {
            enabled: Theme.motionEnabled
            OpacityAnimator { from: 1; to: 0; duration: Theme.popupExitDuration }
        }
        contentItem: ListView {
            clip: true
            spacing: 2
            implicitHeight: contentHeight
            model: control.popup.visible ? control.delegateModel : null
            currentIndex: control.highlightedIndex
            ScrollBar.vertical: QuietScrollBar {}
        }
        background: Rectangle { color: Theme.surface; radius: Theme.dialogRadius; border.width: 1; border.color: Theme.windowBorder }
    }
}
