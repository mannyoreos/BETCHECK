// The Social page: channel tabs, posts (filler people plus real ones), and the leaderboard.
import { Post, User } from "../types";
import { CHANNELS, FAKE_CHAT, FakeMessage } from "../fake";
import { esc, icon, initials, timeAgo } from "../helpers";
import { state, ui } from "../state";

export function renderFakeMessage(m: FakeMessage): string {
  return `<article class="social-card">
    <div class="post-author">
      <div class="profile-orb">${esc(initials(m.user))}</div>
      <div><b>${esc(m.user)}</b><span>${m.minsAgo}m ago</span></div>
    </div>
    <p>${esc(m.text)}</p>
    <div class="post-actions"><span>☺ ${m.likes}</span><span>💬 ${Math.max(1, Math.round(m.likes / 4))}</span><span>↗ Share</span></div>
  </article>`;
}

export function renderPost(post: Post): string {
  return `<article class="social-card">
    <div class="post-author">
      <div class="profile-orb">${esc(initials(post.author))}</div>
      <div><b>${esc(post.author)}</b><span>${timeAgo(post.at)}</span></div>
    </div>
    <p>${esc(post.text)}</p>
  </article>`;
}

export function renderSocial(user: User): string {
  const channelTabs = CHANNELS.map((c) =>
    `<button type="button" class="${c.id === ui.socialChannel ? "active" : ""}" data-action="channel" data-channel="${c.id}">${c.label}</button>`
  ).join("");
  const real = state.posts.filter((p) => p.channel === ui.socialChannel).slice(-30);
  const top = Object.values(state.users).sort((a, b) => b.points - a.points).slice(0, 5);
  const channelLabel = CHANNELS.find((c) => c.id === ui.socialChannel)?.label ?? "Global";
  return `
  <section class="social-layout">
    <div class="social-main">
      <div class="page-heading">
        <span class="eyebrow"><span></span> BETCHECK COMMUNITY</span>
        <h1>The action is better <em>together.</em></h1>
        <p>Talk ${esc(channelLabel)} with the crowd. Share your takes and celebrate every sweat.</p>
      </div>
      <div class="channel-tabs">${channelTabs}</div>
      <form data-form="post" data-channel="${ui.socialChannel}" class="composer">
        <div class="profile-orb">${esc(initials(user.username))}</div>
        <input name="text" maxlength="280" placeholder="Post to ${esc(channelLabel)}..." aria-label="Post">
        <button class="primary-button" type="submit">${icon("plus", 16)} Post</button>
      </form>
      ${FAKE_CHAT[ui.socialChannel].map(renderFakeMessage).join("")}
      ${real.slice().reverse().map(renderPost).join("")}
    </div>
    <aside class="social-aside panel">
      <span class="eyebrow"><span></span> LEADERBOARD</span>
      <h2>Top points</h2>
      ${top.map((u, i) => `<div class="follow-row">
        <div class="profile-orb">${esc(initials(u.username))}</div>
        <div><b>${esc(u.username)}</b><span>${u.points} pts</span></div>
        <span class="rank-num">#${i + 1}</span>
      </div>`).join("")}
    </aside>
  </section>`;
}
