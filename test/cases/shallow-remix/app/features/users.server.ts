export const loadUsers = async (a: { request: Request }) => ({ url: a.request.url });
export const mutateUsers = async (a: { request: Request }) => ({ url: a.request.url });
export const usersMeta = (a: { request: Request }) => [{ title: a.request.url }];
