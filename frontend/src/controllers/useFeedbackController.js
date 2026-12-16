import { useState } from 'react';
import { feedbackModel } from '../models/feedbackModel';
import { useTask } from './useTask';

const EMPTY = { rating: 0, topic: 'idea', message: '' };

/** The feedback form. What was typed stays there if sending fails. */
export function useFeedbackController() {
  const [form, setForm] = useState(EMPTY);
  const [sent, setSent] = useState(false);
  const { busy, err, run } = useTask();

  const setField = (name, value) => setForm(f => ({ ...f, [name]: value }));
  const send = () => run(async () => {
    await feedbackModel.send(form);
    setForm(EMPTY);
    setSent(true);
  });

  return { form, setField, send, sent, again: () => setSent(false), busy, err };
}
