// index.ts - Main entry point for u/SummaryBot
import { reddit, redis } from '@devvit/web/server';
import { handleCommentCommand } from './core/botLogic.js';

// Runs when installed on subreddit
export async function onInstall(): Promise<void> {
  console.log('u/SummaryBot installed!');
}

// Listens for comments + triggers bot
export async function onCommentCreate(commentId: string, postId: string, subredditId: string): Promise<void> {
  try {
    const comment = await reddit.getCommentById(commentId);
    const post = await reddit.getPostById(postId);
    const subreddit = await reddit.getSubredditById(subredditId);
    
    const commentBody = comment.body || '';
    const authorName = comment.authorName || 'unknown';
    
    // Ignore deleted + Bot comments
    if (commentBody === '[deleted]' || authorName === 'u/SummaryBot') {
      return;
    }
    
    // Check if the comment contains a command
    const lowerBody = commentBody.trim().toLowerCase();
    if (lowerBody === '!summary' || lowerBody.startsWith('!wiki ')) {
      await handleCommentCommand(comment.id, post.id, subreddit.name, commentBody, authorName);
    }
    
  } catch (error) {
    console.error('Error in onCommentCreate:', error);
  }
}

// Export triggers
export const triggers = {
  onInstall,
  onCommentCreate,
};