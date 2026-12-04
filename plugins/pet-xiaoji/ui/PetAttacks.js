.pragma library
.import "PetSword.js" as Sword

var types = { sword: Sword.Motion }
function create(kind, art) { return kind === null ? null : new types[kind](art) }
function busy(attack) { return attack !== null && (!!attack.pending || attack.phase !== 'docked') }
