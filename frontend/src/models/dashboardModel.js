import { api } from './api';

export const dashboardModel = {
  load: () => api.dashboard(),
};
