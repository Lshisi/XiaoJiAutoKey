// A short local input recording. Send normal down/hit/up frames; the real
// ownership model decides which hand or sword reacts. Never send system keys.
export function swordExample(Board, simulation) {
    const code = id => Board.keys.find(key => key.id === id).vkCodes[0]
    const hands = ['np_5', 'f']
    const events = [[0,hands,hands], [.24,[...hands,'enter'],['enter']], [1.09,hands,[]],
        [1.20,[...hands,'lctrl'],['lctrl']], [1.86,hands,[]], [2.01,[...hands,'np_ent'],['np_ent']], [2.71,[],[]]]
    let time = 0, next = 0
    return { advance(seconds) {
        const until = time + seconds
        let pose
        do {
            while (next < events.length && time + 1e-7 >= events[next][0]) {
                const [, down, hit] = events[next++]
                simulation.consume({ keys: down.map(id => ({ code: code(id),
                    physicalDown: true, physicalHits: Number(hit.includes(id)), outputDown: false, outputHits: 0 })) },
                true, false, true, 540, 488)
            }
            const end = Math.min(until, time + 1/60, next < events.length ? events[next][0] : Infinity)
            pose = simulation.step(Math.max(0, end - time), 0, 0, true)
            time = end
        } while (until - time > 1e-7)
        return pose
    }, get done() { return next === events.length && simulation.sword.phase === 'docked' } }
}
