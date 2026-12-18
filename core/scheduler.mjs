export class Scheduler {
  cancel() {
    clearTimeout(this.timer)
    this.worker?.terminate()
    this.worker = null
    this.ticket = Symbol()
  }
  defer(delay, callback, job, fail) {
    this.cancel()
    const ticket = this.ticket
    this.timer = setTimeout(() => {
      if (ticket !== this.ticket) return
      if (!job) return callback()
      try {
        const worker = (this.worker = new Worker(job.url, { type: 'module' }))
        worker.onmessage = ({ data }) => {
          if (ticket !== this.ticket) return
          this.cancel()
          callback(data)
        }
        worker.onerror = () => {
          if (ticket !== this.ticket) return
          this.cancel()
          fail()
        }
        worker.postMessage(job.input)
      } catch {
        this.cancel()
        fail()
      }
    }, delay)
  }
}
