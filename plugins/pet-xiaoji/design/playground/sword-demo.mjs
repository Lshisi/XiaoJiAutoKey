// A short local input recording. Send normal down/hit/up frames; the real
// ownership model decides which hand or sword reacts. Never send system keys.
export function swordExample(Board, simulation) {
    const hands = ['np_5', 'f']
    const events = [[0,hands,hands], [.24,[...hands,'enter'],['enter']], [1.09,hands,[]],
        [1.20,[...hands,'lctrl'],['lctrl']], [1.86,hands,[]], [2.01,[...hands,'np_ent'],['np_ent']], [2.71,[],[]]]
    return playExample(Board, simulation, events, () => simulation.attack.phase === 'docked')
}

export function qixiuExample(Board, simulation) {
    return handsExample(Board, simulation, 'dance')
}

export function handsExample(Board, simulation, gesture = 'waving') {
    if (simulation.art.chubbyArm || simulation.art.handParts.leftHand) {
        const events = [
            [.55, ['up'], ['up']], [.67, [], []],
            [1.26, ['f'], ['f']], [1.38, [], []],
            [1.62, [], [], 'blink'], [1.95, [], [], 'idle'],
            [2.00, ['up'], ['up']], [2.13, [], []], [2.24, ['f'], ['f']], [2.37, [], []],
            [2.48, ['up'], ['up']], [2.61, [], []], [2.72, ['f'], ['f']], [2.85, [], []],
            [3.52, ['mouse-left'], ['mouse-left']], [4.00, ['mouse-left', 'f'], ['f']],
            [4.16, ['mouse-left'], []], [4.45, ['mouse-left', 'f'], ['f']], [4.59, ['mouse-left'], []],
            [4.78, [], []], [5.15, [], [], 'blink'], [5.50, [], [], 'idle'], [6.25, [], []]
        ]
        return playExample(Board, simulation, events, () => true)
    }
    const hands = ['np_5', 'f']
    const events = simulation.art.axes.brushGrip ? [
        [.35,['f'],['f']], [.75,[],[]],
        [1.10,['up'],['up']], [1.23,[],[]],
        [1.68,['up','f'],['up','f']], [1.91,['up','f'],['f']], [2.08,['up','f'],['up']],
        [2.25,['f'],[]], [3.28,[],[]],
        [3.68,['mouse-left','f'],['mouse-left','f']], [4.38,[],[]],
        [5.72,[],[],gesture], [7.02,[],[],'idle'], [7.35,[],[]]
    ] : [[0,hands,hands], [.24,[...hands,'enter'],['enter']], [1.10,[],[]],
        [1.45,['mouse-left','f'],['mouse-left','f']], [2.20,[],[]], [2.60,[],[],gesture], [4.40,[],[],'idle']]
    return playExample(Board, simulation, events, () => true)
}

function playExample(Board, simulation, events, settled) {
    const code = id => id === 'mouse-left' ? 1 : Board.keys.find(key => key.id === id).vkCodes[0]
    let time = 0, next = 0
    return { advance(seconds) {
        const until = time + seconds
        let pose
        do {
            while (next < events.length && time + 1e-7 >= events[next][0]) {
                const [, down, hit, action] = events[next++]
                if (action) simulation.select(action, next)
                simulation.consume({ keys: down.map(id => ({ code: code(id), mouse: id === 'mouse-left',
                    physicalDown: true, physicalHits: Number(hit.includes(id)), outputDown: false, outputHits: 0 })) },
                true, false, true, 540, 488)
            }
            const end = Math.min(until, time + 1/60, next < events.length ? events[next][0] : Infinity)
            pose = simulation.step(Math.max(0, end - time), 0, 0, true)
            time = end
        } while (until - time > 1e-7)
        return pose
    }, get done() { return next === events.length && settled() } }
}
