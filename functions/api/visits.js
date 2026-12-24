import { handleVisits } from '../../server/visits.js';

export const onRequest = ({ request, env }) => handleVisits(request, env);
