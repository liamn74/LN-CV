// Building blocks. To add a new one: block('d-name', (el, attr) => { ... })
const make = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
};
const block = (name, render) => customElements.define(name, class extends HTMLElement {
  connectedCallback() {
    if (this.ready) return;
    this.ready = true;
    render(this, key => this.getAttribute(key));
  }
});
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

block('d-header', (el, attr) => {
  const intro = make('div', {},
    attr('stamp') && make('p', { className: 'stamp', textContent: attr('stamp') }),
    make('h1', { textContent: attr('name') }),
    ...el.childNodes);
  const photo = attr('photo')
    ? make('img', { src: attr('photo'), alt: attr('name'), className: 'photo' })
    : make('div', { className: 'photo', textContent: 'Attach photo' });
  // Tabs are built from every d-section on the page
  const tabs = [...document.querySelectorAll('d-section[heading]')].map(section => {
    const text = section.getAttribute('heading');
    return make('a', { href: '#' + slug(text), textContent: text });
  });
  el.append(make('div', { className: 'top' }, intro, make('figure', { className: 'clip' }, photo)),
    make('nav', {}, ...tabs));
});

block('d-section', (el, attr) => {
  el.id = slug(attr('heading'));
  el.prepend(make('h2', { textContent: attr('heading') }));
});

block('d-stat', (el, attr) => el.prepend(
  make('b', { textContent: attr('value') }),
  make('span', { textContent: attr('label') })));

block('d-entry', (el, attr) => {
  const meta = [attr('org'), attr('when')].filter(Boolean).join(', ');
  el.prepend(...[
    attr('logo') && make('img', { className: 'logo', src: attr('logo'), alt: '' }),
    make('h3', { textContent: attr('role') }),
    meta && make('p', { className: 'meta', textContent: meta })
  ].filter(Boolean));
});

block('d-card', (el, attr) => el.prepend(make('h3', { textContent: attr('heading') })));

block('d-chart', (el, attr) => {
  const bars = [...el.querySelectorAll('d-bar')];
  const max = Math.max(1, ...bars.map(bar => Number(bar.getAttribute('value'))));
  bars.forEach(bar => {
    const value = bar.getAttribute('value');
    const fill = make('i');
    fill.style.width = (value / max * 100) + '%';
    bar.className = 'bar';
    bar.append(make('span', { textContent: bar.getAttribute('label') }),
      make('span', {}, fill), make('span', { textContent: value }));
  });
  el.prepend(make('h3', { textContent: attr('heading') }));
});

block('d-contact', (el, attr) => {
  if (attr('linkedin')) el.append(make('a', { className: 'button', href: attr('linkedin'), textContent: 'Connect on LinkedIn' }));
  if (attr('email')) el.append(make('a', { className: 'button', href: 'mailto:' + attr('email'), textContent: 'Send an email' }));
});

block('d-articles', async (el, attr) => {
  try {
    const response = await fetch(attr('src') || 'articles.xml');
    if (!response.ok) throw new Error(response.status);
    const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error('Invalid XML');
    const items = [...xml.querySelectorAll('article')].map(node => {
      const get = tag => node.querySelector(':scope > ' + tag)?.textContent.trim() || '';
      return {
        title: get('title'), date: get('date'), author: get('author'), source: get('source'),
        description: get('description'), link: get('link'),
        body: [...node.querySelectorAll('body > p')].map(p => p.textContent)
      };
    }).sort((a, b) => b.date.localeCompare(a.date))   // newest first
      .slice(0, Number(attr('limit')) || undefined);

    el.replaceChildren(...items.map(item => make('article', {},
      make('p', { className: 'meta', textContent: item.date }),
      make('div', {},
        make('h3', {}, item.link ? make('a', { href: item.link, textContent: item.title }) : item.title),
        make('p', { className: 'meta', textContent: [item.author, item.source].filter(Boolean).join(', ') }),
        make('p', { textContent: item.description }),
        item.body.length && make('details', {},
          make('summary', { textContent: 'Read the article' }),
          ...item.body.map(text => make('p', { textContent: text })))))));
  } catch (error) {
    el.textContent = 'Articles didn’t load. Check that articles.xml is valid, and view the page through a web server rather than opening the file directly.';
    console.error(error);
  }
});
