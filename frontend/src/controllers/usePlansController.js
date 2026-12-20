import { useState } from 'react';
import { api } from '../models/api';
import { paymentModel } from '../models/paymentModel';
import { recruiterModel } from '../models/recruiterModel';
import { toast } from './toast';
import { useLoad } from './useLoad';

/** The Plans page: Premium for a job seeker, featured jobs for a recruiter. */
export function usePlansController({ user, setUser }) {
  const recruiter = user.accountType === 'recruiter';
  const { data, setData, busy, err, run } = useLoad(async () => ({
    ...(await paymentModel.load()),
    jobs: recruiter ? (await recruiterModel.postings()).filter(p => p.accepting) : [],
  }));
  const [paying, setPaying] = useState(null);

  const reload = async () => setData({ ...(await paymentModel.load()), jobs: recruiter ? (await recruiterModel.postings()).filter(p => p.accepting) : [] });

  const pay = (plan, postId) => run(async () => {
    setPaying(postId ?? plan);
    try {
      const payment = await paymentModel.pay(plan, user, postId);
      if (!payment) return;
      toast(plan === 'premium' ? 'Premium is on. Thank you!' : `“${payment.job}” is featured. Thank you!`, 'party');
      if (plan === 'premium') setUser({ ...user, ...(await api.me()).user, premium: true });
      await reload();
    } finally {
      setPaying(null);
    }
  });

  return { data, busy, err, paying, recruiter, pay };
}
