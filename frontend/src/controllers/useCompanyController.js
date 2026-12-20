import { useState } from 'react';
import { recruiterModel } from '../models/recruiterModel';
import { toast } from './toast';
import { useLoad } from './useLoad';
import { useTask } from './useTask';

/** The recruiter's company. `data` is { company }, and the company is null until it is filled in. */
export const useCompanyController = () => useLoad(async () => ({ company: await recruiterModel.company() }));

/** The form with the recruiter's and the company's details. */
export function useCompanyFormController({ company, user, onSaved }) {
  const [form, setForm] = useState(() => recruiterModel.companyForm(company, user));
  const { busy, err, run } = useTask();

  const setField = (name, value) => setForm(f => ({ ...f, [name]: value }));
  const chooseLogo = file => file && run(async () => setField('logo', await recruiterModel.logoFromFile(file)));
  const save = () => run(async () => {
    const saved = await recruiterModel.saveCompany(form);
    toast('Company details saved.');
    onSaved(saved);
  });

  return { form, setField, chooseLogo, save, busy, err };
}

/** Verifying the company with a code sent to the work email. `onVerified` gets the company marked verified. */
export function useVerifyController({ company, onVerified }) {
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const { busy, err, run } = useTask();

  const send = () => run(async () => {
    const { verified, sent_to } = await recruiterModel.verifyCompany();
    if (verified) return onVerified({ ...company, verified });
    setSentTo(sent_to);
    toast(`We sent a code to ${sent_to}.`);
  });
  const confirm = () => run(async () => {
    await recruiterModel.confirmCompany(code);
    toast('Your company is verified.');
    onVerified({ ...company, verified: true });
  });

  return { sentTo, code, setCode, send, confirm, busy, err };
}
