// core/botLogic.ts - The brain of u/SummaryBot
import { reddit, redis } from '@devvit/web/server';

// Helper: Generate a simple summary (first 3 sentences)
export async function generateSummary(text: string): Promise<string> {
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
  const summarySentences = sentences.slice(0, 3);
  let summary = summarySentences.join(' ');
  if (sentences.length > 3) summary += '...';
  return summary || "Could not generate a summary for this content.";
}

// Helper: Search for relevant past posts
export async function searchRelevantPost(query: string, subredditName: string): Promise<string | null> {
  try {
    const results = await reddit.search({
      query: query,
      subredditName: subredditName,
      limit: 1,
      sort: 'relevance',
      timeFrame: 'all',
    });
    const firstPost = results[0];
    if (firstPost) {
      return `I found a relevant past discussion: **[${firstPost.title}](${firstPost.permalink})** (Score: ${firstPost.score})`;
    }
    return null;
  } catch (error) {
    console.error(`Search failed for query "${query}":`, error);
    return null;
  }
}

// Main command handler
export async function handleCommentCommand(commentId: string, postId: string, subredditName: string, commentBody: string, authorName: string): Promise<void> {
  const lowerBody = commentBody.trim().toLowerCase();
  
  // Handle !summary command
  if (lowerBody === '!summary') {
    const redisKey = `summary:${postId}:${authorName}`;
    const existing = await redis.get(redisKey);
    
    if (existing) {
      await reddit.submitComment({
        id: commentId,
        text: "You've already requested a summary for this post. Please wait a while.",
      });
      return;
    }
    
    await redis.set(redisKey, 'true', { expiration: 86400 }); // 24-hour cooldown
    
    const post = await reddit.getPostById(postId);
    const comments = await post.comments.getAll();
    
    let summaryText = `**Summary for you, u/${authorName}!**\n\n`;
    summaryText += `**Post:** ${post.title}\n`;
    summaryText += `**Summary:** ${await generateSummary(post.body || '')}\n\n`;
    summaryText += `**Top Comment Summary:**\n`;
    
    if (comments[0]) {
      summaryText += `> ${await generateSummary(comments[0].body || '')}\n`;
    } else {
      summaryText += `> No comments to summarize yet.\n`;
    }
    summaryText += `\n---\n*Beep boop, I'm a bot summarizing content. This is an experimental feature.*`;
    
    await reddit.submitComment({ id: commentId, text: summaryText });
  }
  
  // Handle !wiki command
  else if (lowerBody.startsWith('!wiki ')) {
    const query = lowerBody.substring(6).trim();
    if (query.length < 3) return;
    
    const result = await searchRelevantPost(query, subredditName);
    let replyText = `**Wiki search for '${query}':**\n\n`;
    if (result) {
      replyText += result;
    } else {
      replyText += `No previous posts found about '${query}'. Be the first to ask or post about it!`;
    }
    await reddit.submitComment({ id: commentId, text: replyText });
  }
}