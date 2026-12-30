const state = {
  room: null,
  isTakingPenalty: false,
  currentRedKit: { name: "ĐỎ", angle: 0, textColor: 0xffffff, colors: [0xe56e56], isCustom: false },
  currentBlueKit: { name: "XANH", angle: 0, textColor: 0xffffff, colors: [0x5689e5], isCustom: false },
  currentRedGkKit: { name: "GK ĐỎ", angle: 0, textColor: 0xffffff, colors: [0x222222] },
  currentBlueGkKit: { name: "GK XANH", angle: 0, textColor: 0xffffff, colors: [0x2ecc71] },
};

module.exports = {
  get room() { return state.room; },
  set room(v) { state.room = v; },
  get isTakingPenalty() { return state.isTakingPenalty; },
  set isTakingPenalty(v) { state.isTakingPenalty = Boolean(v); },
  get currentTickPlayers() { return state.room ? state.room.getPlayerList() : []; },
  get currentRedKit() { return state.currentRedKit; },
  set currentRedKit(v) { state.currentRedKit = v; },
  get currentBlueKit() { return state.currentBlueKit; },
  set currentBlueKit(v) { state.currentBlueKit = v; },
  get currentRedGkKit() { return state.currentRedGkKit; },
  set currentRedGkKit(v) { state.currentRedGkKit = v; },
  get currentBlueGkKit() { return state.currentBlueGkKit; },
  set currentBlueGkKit(v) { state.currentBlueGkKit = v; },
};
