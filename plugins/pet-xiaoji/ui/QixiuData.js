.pragma library

var rig = {
    id: 'qixiu',
    anatomy: [2, 13, 70, 84],
    deskOffset: [8, 22],
    profile: [36, 13, 97],
    headBounds: { left: 7, top: 0, width: 61, bottom: 48 },
    crownBounds: [29, 0, 26, 20],
    axes: {
        collar: [36, 50],
        // Native 95x98 coordinates: [shoulderX, shoulderY, restPalmX, restPalmY].
        // Both shoulder roots tuck behind collar.png along the outer body flanks,
        // and the right arm moves cleanly in front of the double ribbons on body.png.
        leftHand: [9.5, 50.5, -1, 62.5],
        rightHand: [63, 49.5, 73.5, 62.5]
    },
    privacyShoulders: [[7, 57.5], [64.5, 58]],
    reach: 26,
    mouseReach: 32,
    chubbyArm: {
        pixelStep: 1,
        palmScale: 1.04,
        strokeWidth: 1.75,
        armShoulderR: 3.4,
        armMidR: 3.8,
        armWristR: 3.4,
        armCurve: 2.2,
        colors: {
            ink: '#3e0609',
            armLight: '#fdd8db',
            armBase: '#fbc1c7',
            armShade: '#f4adb5',
            palmLight: '#fde3e6',
            palmBase: '#fbc1c7',
            palmShade: '#f4adb5'
        }
    },
    eyeCenters: [[22.5, 36.5], [48.5, 35.5]],
    eyeSize: [10, 5],
    mouth: [35.5, 40.5],
    cheeks: [[17, 42], [53.5, 42]],
    paintedEyes: true,
    pixelArt: true,
    nearestNeighbor: true,
    rects: {
        body: [0, 0, 95, 98],
        collar: [0, 0, 95, 98]
    },
    sourceSizes: { body: [95, 98], collar: [95, 98] }
}
