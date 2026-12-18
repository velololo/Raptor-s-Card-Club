import { decide } from './bots.mjs'
self.onmessage = ({ data }) => self.postMessage(decide(data))
