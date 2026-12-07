function videoIdentity(value) {
  if (typeof value !== 'string' || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^www\./, '');

  if (host === 'rutube.ru') {
    const id = /^\/video\/([a-f0-9]{32})\/?$/i.exec(url.pathname)?.[1];
    return id ? `rutube:${id.toLowerCase()}` : null;
  }

  if (host === 'vkvideo.ru' || host === 'vk.com') {
    const id = /^\/video(-?\d+_\d+)\/?$/.exec(url.pathname)?.[1];
    return id ? `vk:${id}` : null;
  }

  let id;
  if (host === 'youtu.be') id = /^\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
  else if (['youtube.com', 'm.youtube.com'].includes(host) && url.pathname === '/watch') id = url.searchParams.get('v');
  return id && /^[\w-]{11}$/.test(id) ? `youtube:${id}` : null;
}

export const isVideoSource = value => Boolean(videoIdentity(value));

export function hasVideoSource(publication) {
  if (!publication) return false;
  return [publication.sourceUrl, publication.conference?.url, publication.videoUrl].some(isVideoSource);
}

export function additionalVideoUrl(publication) {
  if (!publication?.videoUrl) return null;
  const video = videoIdentity(publication.videoUrl);
  if (!video || video === videoIdentity(publication.sourceUrl) || video === videoIdentity(publication.conference?.url)) return null;
  return publication.videoUrl;
}
