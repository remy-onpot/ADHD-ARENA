import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, RateLimitType } from '@/lib/rate-limit';

interface WithRateLimitOptions {
  type: RateLimitType;
  identifier?: (req: NextRequest) => string;
}

export function withRateLimit(
  handler: (req: NextRequest) => Promise<Response>,
  options: WithRateLimitOptions
) {
  return async (request: NextRequest) => {
    const forwardedFor = request.headers.get('x-forwarded-for');
    const fallbackIdentifier = forwardedFor?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip')
      || 'anonymous';

    // Get identifier (IP or user ID)
    const identifier = options.identifier 
      ? options.identifier(request)
      : fallbackIdentifier;
    
    const { success, limit, remaining, reset } = await rateLimit(identifier, options.type);
    
    if (!success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded', retryAfter: reset },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': reset.toString(),
          },
        }
      );
    }
    
    const response = await handler(request);
    
    // Add rate limit headers to successful responses
    response.headers.set('X-RateLimit-Limit', limit.toString());
    response.headers.set('X-RateLimit-Remaining', remaining.toString());
    
    return response;
  };
}
