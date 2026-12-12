// 酒馆扩展入口：加载壳并挂到宿主窗口
import { init, pushMessage, shutdown, startup } from './src/shell.js';
init().catch((e) => console.error('[vrm-tavern] init failed', e));
export { init, pushMessage, shutdown, startup };
