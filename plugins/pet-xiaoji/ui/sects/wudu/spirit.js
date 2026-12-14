.pragma library

// 五毒共用的碧紫灵蝶粒子配置。
var spiritBloom = {
    count: 8, phase: 0.22, rx: 14, ry: 10, speed: 44, speedAlt: 18, vyScale: 0.56, vyBias: -16,
    colors: ['#9a68e8', '#3ad0c4', '#e3c9ff', '#ffe58f'], accent: '#f6eeff',
    life: 0.84, lifeAlt: 0.14,
    kind: function(i) { return i % 3 === 2 ? 'star' : 'butterfly' },
    size: function(i) { return i % 3 === 2 ? 2.6 : 2.9 }
}
