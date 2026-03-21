interface AnalyticsEvent {
  event: string;
  properties?: Record<string, unknown>;
  timestamp: Date;
}

class Analytics {
  private queue: AnalyticsEvent[] = [];
  private flushInterval: ReturnType<typeof setInterval> | null = null;
  
  constructor() {
    if (typeof window !== 'undefined') {
      this.flushInterval = setInterval(() => this.flush(), 5000);
    }
  }
  
  track(event: string, properties?: Record<string, unknown>) {
    this.queue.push({
      event,
      properties,
      timestamp: new Date(),
    });
    
    // Flush immediately for important events
    if (event === 'conversation_completed' || event === 'error') {
      this.flush();
    }
  }
  
  private async flush() {
    if (this.queue.length === 0) return;
    
    const events = [...this.queue];
    this.queue = [];
    
    // Send to analytics endpoint
    try {
      await fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events }),
        keepalive: true,
      });
    } catch {
      // Put events back in queue
      this.queue.unshift(...events);
    }
  }
  
  destroy() {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
    }
    this.flush();
  }
}

export const analytics = new Analytics();
