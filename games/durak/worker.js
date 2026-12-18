import { choose } from './engine.mjs'
self.onmessage = ({ data }) => self.postMessage(choose(data.view, data.level))
