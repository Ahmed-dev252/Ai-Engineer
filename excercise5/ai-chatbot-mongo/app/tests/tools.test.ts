import { describe, it, expect } from 'vitest';
import { runMongoTool, searchMovieTool, getJokeTool }from '../../lib/tools'; 

describe('Three Chatbot Tools Tests', () => {
  it('1. Blocks unsafe MongoDB operators', async () => {
    await expect(
      runMongoTool({ collection: 'movies', operation: 'find', query: { $where: 'this.rating > 5' } })
    ).rejects.toThrow();
  });

  it('2. Handles missing movie title validation', async () => {
    await expect(searchMovieTool({})).rejects.toThrow();
  });

  it('3. Fetches a joke or uses MongoDB fallback', async () => {
    const result = await getJokeTool({ category: 'dad' });
    expect(result.type).toBe('joke');
    expect(result.joke.content.length).toBeGreaterThan(3);
  });
});
