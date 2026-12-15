import { jobSearchModel } from '../../models/jobSearchModel';

/** Suggestions for the location boxes. */
export default function PlaceList() {
  return <datalist id="job-places">{jobSearchModel.PLACES.map(p => <option key={p} value={p} />)}</datalist>;
}
