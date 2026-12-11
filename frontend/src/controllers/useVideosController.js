import { useState } from 'react';
import { roadmapModel } from '../models/roadmapModel';

/**
 * The video lectures row of one roadmap task. Videos are loaded the first time it opens,
 * so YouTube's small daily limit is only used for topics the user looks at.
 */
export function useVideosController(roadmapId, item) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !data) {
      roadmapModel.loadVideos(roadmapId, item.id).then(
        setData,
        // Without the videos, the search still works.
        () => setData({ videos: [], search: roadmapModel.videoLink(item.topic) }),
      );
    }
  };

  return { open, toggle, loading: open && !data, videos: data?.videos ?? [], search: data?.search ?? roadmapModel.videoLink(item.topic) };
}
