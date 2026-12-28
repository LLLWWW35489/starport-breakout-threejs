// src/audio.js —— 【存根】WebAudio 实时合成音效（不加载任何音频文件）
// 参考实现对应文件约 3 KB。
export function createAudio() {
  // TODO: 参考 docs/design_spec.md §5 的音效表：
  //   用 OscillatorNode（sine/square/sawtooth/triangle）与噪声 buffer 合成：
  //   shoot(武器越高越低沉) / kill / playerHit / bomb / pickup / dash / waveClear / waveStart /
  //   bossPhase / enemyShoot / telegraph / victory(三连上行音) / gameOver
  //   需要用户手势后 unlock()（浏览器自动播放策略），无头环境静音不影响规则。
  return {
    unlock() { /* TODO */ },
    setMuted(v) { /* TODO */ },
    isMuted() { return true; },
    handleEvents(events) { /* TODO: 消费本 tick 事件并播音 */ }
  };
}