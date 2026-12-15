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
