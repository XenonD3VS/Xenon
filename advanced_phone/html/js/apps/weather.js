'use strict';
/* ==========================================================================
   Weather – current game weather with hourly / 10 day forecast
   ========================================================================== */

OS.registerApp({
  id: 'weather',
  name: 'Weather',
  statusBar: 'light',
  create(el) {
    el.classList.add('weather-app');
    const scroll = h('div.wx-scroll');
    el.appendChild(scroll);
    const fx = h('div.wx-fx');
    el.prepend(fx);

    // deterministic pseudo random so the forecast does not jump around
    const rnd = seed => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };
    const ORDER = ['EXTRASUNNY', 'CLEAR', 'CLOUDS', 'OVERCAST', 'RAIN', 'CLEARING', 'THUNDER', 'FOGGY'];

    const theme = (w, hour) => {
      const night = hour < 6 || hour >= 21;
      if (['RAIN', 'THUNDER'].includes(w)) return night ? 'wxt-storm-night' : 'wxt-rain';
      if (['OVERCAST', 'FOGGY', 'SMOG', 'CLOUDS'].includes(w)) return night ? 'wxt-cloud-night' : 'wxt-cloud';
      if (['SNOW', 'BLIZZARD', 'SNOWLIGHT', 'XMAS'].includes(w)) return 'wxt-snow';
      if (hour >= 19 && hour < 21) return 'wxt-dusk';
      if (hour >= 5 && hour < 7) return 'wxt-dawn';
      return night ? 'wxt-night' : 'wxt-day';
    };

    const render = w => {
      const hour = w.hour != null ? w.hour : OS.now().getHours();
      const temp = Weather.temp(w);
      const th = theme(w.weather, hour);
      if (el.dataset.theme) el.classList.remove(el.dataset.theme);
      el.dataset.theme = th;
      el.classList.add(th);
      const fxKind = ['RAIN', 'THUNDER'].includes(w.weather) ? 'rain' : ['SNOW', 'BLIZZARD', 'SNOWLIGHT', 'XMAS'].includes(w.weather) ? 'snow' : (hour < 6 || hour >= 21) ? 'stars' : '';
      if (fx.dataset.kind !== fxKind) { clear(fx); fx.dataset.kind = fxKind; fx.className = 'wx-fx ' + fxKind; }
      if (!fx.childElementCount && fxKind) {
        for (let i = 0; i < 60; i++) fx.appendChild(h('i', { style: { left: (rnd(i) * 100) + '%', top: (rnd(i + 99) * 100) + '%', animationDelay: (-rnd(i + 7) * 3) + 's', animationDuration: (0.6 + rnd(i + 3) * 0.8) * (fx.classList.contains('snow') ? 6 : 1) + 's' } }));
      }
      const day = OS.now().getDate();
      const hours = Array.from({ length: 24 }, (_, i) => {
        const hh = (hour + i) % 24;
        const cond = i < 3 ? w.weather : i < 8 ? (w.nextWeather || w.weather) : ORDER[Math.floor(rnd(day * 31 + hh) * 4)];
        return { label: i === 0 ? t('Now') : String(hh).padStart(2, '0'), icon: Weather.icon(cond, hh), temp: Weather.temp({ weather: cond, hour: hh }), rain: ['RAIN', 'THUNDER'].includes(cond) ? Math.round(40 + rnd(hh) * 50) : 0 };
      });
      const days = Array.from({ length: 10 }, (_, i) => {
        const cond = i === 0 ? w.weather : ORDER[Math.floor(rnd(day + i * 13) * ORDER.length)];
        const base = Weather.temps[cond] != null ? Weather.temps[cond] : 20;
        const lo = Math.round(base - 8 + rnd(i + day) * 3), hi = Math.round(base + 1 + rnd(i * 3 + day) * 4);
        const d = new Date(OS.now()); d.setDate(d.getDate() + i);
        return { label: i === 0 ? t('Today') : d.toLocaleDateString(Fmt.cfg.dateLocale, { weekday: 'short' }), icon: Weather.icon(cond, 12), lo, hi, rain: ['RAIN', 'THUNDER'].includes(cond) };
      });
      const minT = Math.min(...days.map(d => d.lo)), maxT = Math.max(...days.map(d => d.hi));
      const wind = Math.round(6 + rnd(day + hour) * (['THUNDER', 'RAIN'].includes(w.weather) ? 40 : 18));
      const humid = ['RAIN', 'THUNDER', 'FOGGY'].includes(w.weather) ? 88 : Math.round(38 + rnd(day) * 30);
      const tile = (glyph, title, value, sub, extra) => h('div.wx-tile', h('div.wx-tile-h', icon(glyph, '', 13), title), h('div.wx-tile-v', value), extra || null, sub ? h('div.wx-tile-s', sub) : null);

      swap(scroll,
        h('div.wx-hero',
          h('div.wx-loc', icon('location', '', 12), t('My Location')),
          h('div.wx-city', w.city || OS.config.city || 'Los Santos'),
          h('div.wx-temp', `${temp}°`),
          h('div.wx-cond', Weather.label(w.weather)),
          h('div.wx-hl', `${t('H')}:${days[0].hi}°  ${t('L')}:${days[0].lo}°`)),
        h('div.wx-card',
          h('div.wx-card-note', w.nextWeather && w.nextWeather !== w.weather ? t('{cond} expected in the next hours.', { cond: Weather.label(w.nextWeather) }) : t('Conditions are expected to stay similar for the rest of the day.')),
          h('div.wx-hours', hours.map(x => h('div.wx-hour', h('span', x.label), x.rain ? h('small', `${x.rain}%`) : null, h('i', { html: iconHTML(x.icon, 24) }), h('b', `${x.temp}°`))))),
        h('div.wx-card',
          h('div.wx-card-h', icon('calendar', '', 13), t('10-DAY FORECAST')),
          days.map(d => h('div.wx-day',
            h('span.wx-day-l', d.label),
            h('i', { html: iconHTML(d.icon, 22) }),
            h('span.wx-day-lo', `${d.lo}°`),
            h('div.wx-bar', h('em', { style: { left: ((d.lo - minT) / (maxT - minT || 1)) * 100 + '%', right: (100 - ((d.hi - minT) / (maxT - minT || 1)) * 100) + '%' } }), d === days[0] ? h('b', { style: { left: ((temp - minT) / (maxT - minT || 1)) * 100 + '%' } }) : null),
            h('span.wx-day-hi', `${d.hi}°`)))),
        h('div.wx-tiles',
          tile('sun-fill', t('UV INDEX'), String(hour > 9 && hour < 17 && !['RAIN', 'THUNDER', 'OVERCAST'].includes(w.weather) ? 6 : 1), hour > 9 && hour < 17 ? t('Moderate') : t('Low')),
          tile('wind', t('WIND'), `${wind} km/h`, t('Gusts up to {n} km/h', { n: wind + 9 })),
          tile('drop', t('HUMIDITY'), `${humid} %`, t('The dew point is {n}° right now.', { n: temp - 6 })),
          tile('thermometer', t('FEELS LIKE'), `${temp + (humid > 70 ? 2 : -1)}°`, humid > 70 ? t('Humidity is making it feel warmer.') : t('Similar to the actual temperature.')),
          tile('sun', t('SUNSET'), '20:47', t('Sunrise: {t}', { t: '06:12' })),
          tile('eye', t('VISIBILITY'), w.weather === 'FOGGY' ? '0,8 km' : '16 km', w.weather === 'FOGGY' ? t('Fog is reducing visibility.') : t('Perfectly clear view.'))),
        h('div.wx-foot', t('Weather for {city}', { city: w.city || OS.config.city || 'Los Santos' })));
    };

    const load = async () => {
      const w = Shell.weather || (await NUI.post('world')) || { weather: 'CLEAR', hour: OS.now().getHours(), city: OS.config.city };
      render(w);
    };
    const off = Bus.on('weather', w => render(w));
    load();
    return { onShow: () => { Shell.fetchWeather(); load(); }, destroy: off };
  },
});
