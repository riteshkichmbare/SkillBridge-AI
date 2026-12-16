import { api } from './api';

export const MAX_MESSAGE = 1000;

export const feedbackModel = {
  RATINGS: [[1, 'Very bad'], [2, 'Bad'], [3, 'Okay'], [4, 'Good'], [5, 'Great']],
  TOPICS: [['idea', 'An idea'], ['problem', 'Something is not working'], ['like', 'Something I like'], ['other', 'Something else']],

  async send({ rating, topic, message }) {
    if (!rating) throw new Error('Choose a rating from 1 to 5 stars.');
    if (topic === 'problem' && !message.trim()) throw new Error('Tell us what is not working, so we can fix it.');
    return api.sendFeedback({ rating, topic, message });
  },
};
