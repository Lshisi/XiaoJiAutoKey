.pragma library

var rig = {
    id: 'shaolin',
    anatomy: [0, 14, 78, 83],
    deskOffset: [8, 25],
    profile: [36, 15, 97],
    headBounds: { left: 9, top: 1, width: 63, bottom: 52 },
    crownBounds: [30, 1, 20, 18],
    axes: {
        collar: [40, 51],
        // Native 86x98 coordinates: [shoulderX, shoulderY, restPalmX, restPalmY].
        // Left arm hangs from behind the beads; right arm sits inside the lotus cape
        // (in front of body.png's dark back lining, behind collar.png's front lotus panel).
        leftHand: [11.5, 51.5, -1, 64],
        rightHand: [67, 58, 78.5, 70.8]
    },
    privacyShoulders: [[9.5, 57], [76, 70.5]],
    reach: 26,
    mouseReach: 32,
    chubbyArm: {
        pixelStep: 1,
        palmScale: 1.04,
        strokeWidth: 1.75,
        armShoulderR: 3.4,
        armMidR: 3.8,
        armWristR: 3.4,
        armCurve: 1.6,
        colors: {
            ink: '#3a1b00',
            armLight: '#fde4a6',
            armBase: '#fcd782',
            armShade: '#f5be5e',
            palmLight: '#feebc0',
            palmBase: '#fcd782',
            palmShade: '#f5be60'
        }
    },
    eyeCenters: [[23.5, 35.5], [51, 35.5]],
    eyeSize: [11.5, 5],
    mouth: [36, 41],
    cheeks: [[18, 42], [56, 42]],
    paintedEyes: true,
    pixelArt: true,
    nearestNeighbor: true,
    rects: {
        body: [0, 0, 86, 98],
        collar: [0, 0, 86, 98]
    },
    sourceSizes: { body: [86, 98], collar: [86, 98] }
}
