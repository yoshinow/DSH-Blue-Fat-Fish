window.__ModuleLoader__.load({
  id: 'dsh-blue-fat-fish',
  factory: function (require) {
    var React = require('react')
    var h = React.createElement
    var SETTINGS_URL = '/dsh-blue-fat-fish/settings'
    var ICON_URL = '/plugins/dsh-blue-fat-fish/assets/icon.png'
    var NS = 'blue-fat-fish-settings'
    var zh = {
      reminders: 'AI 提醒', tokenBill: '账单提醒', stepReminder: '100 步提醒',
      enabled: '已开启', disabled: '已关闭',
      tokenBillHint: '测试功能：每轮账单都会发给AI，然而并不知道AI会干什么！',
      stepReminderHint: '会话进行到第 80、90 步时，提醒 AI 收尾并整理进度。不会限制实际步数。',
      saved: '提醒设置已保存。', loading: '正在读取设置…', readError: '读取设置失败：', saveError: '保存设置失败：',
    }
    var en = {
      reminders: 'AI reminders', tokenBill: 'Token usage reminder', stepReminder: '100-step reminder',
      enabled: 'On', disabled: 'Off',
      tokenBillHint: 'Experimental: the AI receives a usage report each turn. How it uses the report is up to the AI!',
      stepReminderHint: 'Remind the AI to wrap up and summarize progress at steps 80 and 90 of the session. This does not impose a step limit.',
      saved: 'Reminder settings saved.', loading: 'Loading settings…', readError: 'Could not load settings: ', saveError: 'Could not save settings: ',
    }
    var C = {
      label: 'var(--dsw-alias-label-primary)',
      dim: 'var(--dsw-alias-label-secondary)',
      border: 'var(--dsw-alias-border-l1)',
      borderStrong: 'var(--dsw-alias-border-l2)',
      layer: 'var(--dsw-alias-bg-layer-1)',
      brand: 'var(--dsw-alias-brand-primary)',
      onBrand: 'var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-layer-1))',
      warn: 'var(--dsw-alias-state-warn-primary)',
    }
    var S = {
      page: { display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '720px' },
      intro: { fontSize: '12.5px', lineHeight: 1.7, color: C.dim, margin: 0 },
      card: {
        border: '1px solid ' + C.border,
        borderRadius: '12px',
        background: C.layer,
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      },
      sectionTitle: { fontSize: '13px', fontWeight: 600, color: C.label },
      option: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        width: '100%',
        textAlign: 'left',
        padding: '12px 14px',
        borderRadius: '10px',
        border: '1px solid ' + C.borderStrong,
        background: 'transparent',
        color: C.label,
        cursor: 'pointer',
      },
      optionActive: {
        border: '1px solid ' + C.brand,
        background: 'color-mix(in srgb, ' + C.brand + ' 12%, transparent)',
      },
      radio: {
        width: '16px',
        height: '16px',
        borderRadius: '50%',
        border: '1px solid ' + C.borderStrong,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
        marginTop: '2px',
      },
      radioActive: { borderColor: C.brand },
      radioDot: { width: '8px', height: '8px', borderRadius: '50%', background: C.brand },
      optionBody: { display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 auto', minWidth: 0 },
      optionHead: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
      optionTitle: { fontSize: '13px', fontWeight: 600, color: C.label },
      optionDesc: { fontSize: '12px', lineHeight: 1.6, color: C.dim },
      badge: {
        fontSize: '11px',
        padding: '1px 8px',
        borderRadius: '999px',
        border: '1px solid ' + C.borderStrong,
        color: C.dim,
      },
      status: { fontSize: '12px', lineHeight: 1.7, color: C.label },
      note: { fontSize: '12px', lineHeight: 1.7, color: C.dim },
      ok: { fontSize: '12px', color: 'var(--dsw-alias-state-success-primary)' },
      error: { fontSize: '12px', color: C.warn, overflowWrap: 'anywhere' },
    }
    var MODES = [
      {
        value: 'direct-first',
        title: '直连优先',
        desc: '先尝试官方原始地址；只有预计明显过慢或直连失败时，才考虑适用镜像或已配置的代理。',
      },
      {
        value: 'speed-first',
        title: '速度优先',
        desc: '比较可用线路的实测表现，估算完整下载耗时，优先选择预计最快且可验证的线路。',
      },
    ]

    function titleOf(mode) {
      return mode === 'speed-first' ? '速度优先' : '直连优先'
    }

    function SettingsIcon(props) {
      var size = (props && props.size) || 18
      return h(
        'img',
        {
          src: ICON_URL,
          width: size,
          height: size,
          alt: '',
          'aria-hidden': true,
          style: { display: 'block', width: size, height: size, objectFit: 'cover', borderRadius: '4px' },
        },
      )
    }

    function SettingsPage(props) {
      var t = (props && props.t) || function (key) { return zh[key] }
      var statePair = React.useState(null)
      var state = statePair[0]
      var setState = statePair[1]
      var busyPair = React.useState(false)
      var busy = busyPair[0]
      var setBusy = busyPair[1]
      var noticePair = React.useState('')
      var notice = noticePair[0]
      var setNotice = noticePair[1]
      var errorPair = React.useState('')
      var error = errorPair[0]
      var setError = errorPair[1]

      var load = React.useCallback(function () {
        return fetch(SETTINGS_URL, { cache: 'no-store' })
          .then(function (response) {
            return response.json().then(function (data) {
              if (!response.ok || !data.ok) throw new Error(data.error || 'HTTP ' + response.status)
              return data
            })
          })
          .then(function (data) {
            setState(data)
            setError('')
          })
          .catch(function (err) {
            setError(t('readError') + String((err && err.message) || err))
          })
      }, [])

      React.useEffect(function () {
        load()
      }, [load])

      var save = function (patch) {
        if (busy) return
        setBusy(true)
        setNotice('')
        setError('')
        fetch(SETTINGS_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        })
          .then(function (response) {
            return response.json().then(function (data) {
              if (!response.ok || !data.ok) throw new Error(data.error || 'HTTP ' + response.status)
              return data
            })
          })
          .then(function (data) {
            setState(data)
            setNotice(patch.downloadMode ? '已保存，后续加载下载技能时会使用“' + titleOf(data.downloadMode) + '”。' : t('saved'))
          })
          .catch(function (err) {
            setError(t('saveError') + String((err && err.message) || err))
          })
          .then(function () {
            setBusy(false)
          })
      }

      if (state === null) {
        return h('div', { style: error === '' ? S.note : S.error }, error === '' ? t('loading') : error)
      }

      return h(
        'div',
        { style: S.page },
        h('div', { style: S.card },
          h('div', { style: S.sectionTitle }, t('reminders')),
          ['tokenBill', 'stepReminder'].map(function (key) {
            var enabled = state[key] === true
            var hintId = 'blue-fat-fish-' + key + '-hint'
            return h('button', {
              key: key, type: 'button', role: 'switch', disabled: busy,
              'aria-label': t(key), 'aria-describedby': hintId, 'aria-checked': enabled,
              style: Object.assign({}, S.option, { alignItems: 'center', flexWrap: 'wrap', cursor: busy ? 'progress' : 'pointer' }),
              onClick: function () { save({ [key]: !enabled }) },
            },
            h('span', { style: Object.assign({}, S.optionBody, { flexBasis: '150px' }) },
              h('span', { style: S.optionTitle }, t(key)),
              h('span', { style: S.optionDesc, id: hintId }, t(key + 'Hint')),
            ),
            h('span', { 'aria-hidden': true, style: { display: 'flex', alignItems: 'center', gap: '10px', marginLeft: 'auto', flexShrink: 0 } },
              h('span', { style: { fontSize: '13px', fontWeight: 600, color: enabled ? C.label : C.dim } }, t(enabled ? 'enabled' : 'disabled')),
              h('span', { style: {
                display: 'flex', alignItems: 'center', justifyContent: enabled ? 'flex-end' : 'flex-start',
                width: '44px', height: '24px', boxSizing: 'border-box', padding: '2px',
                borderRadius: '999px', cornerShape: 'round', border: '1px solid ' + (enabled ? C.brand : C.dim),
                background: enabled ? C.brand : C.layer,
              } }, h('span', { style: {
                width: '18px', height: '18px', borderRadius: '50%', cornerShape: 'round',
                background: enabled ? C.onBrand : C.dim,
              } })),
            ))
          }),
        ),
        notice === '' ? null : h('div', { role: 'status', style: S.ok }, notice),
        error === '' ? null : h('div', { role: 'alert', style: S.error }, error),
        h(
          'p',
          { style: S.intro },
          '选择蓝色大肥鱼在加载“下载资源”技能时默认采用的线路策略。对话中明确指定的策略仍然优先。',
        ),
        h(
          'div',
          { style: S.card },
          h('div', { style: S.sectionTitle }, '下载线路策略'),
          MODES.map(function (item) {
            var active = state.downloadMode === item.value
            return h(
              'button',
              {
                key: item.value,
                type: 'button',
                role: 'radio',
                'aria-checked': active,
                'aria-busy': busy,
                disabled: busy,
                style: Object.assign({}, S.option, active ? S.optionActive : null, busy ? { opacity: 0.65 } : null),
                onClick: function () {
                  save({ downloadMode: item.value })
                },
              },
              h(
                'span',
                { style: Object.assign({}, S.radio, active ? S.radioActive : null) },
                active ? h('span', { style: S.radioDot }) : null,
              ),
              h(
                'span',
                { style: S.optionBody },
                h(
                  'span',
                  { style: S.optionHead },
                  h('span', { style: S.optionTitle }, item.title),
                  active ? h('span', { style: S.badge }, '当前生效') : null,
                ),
                h('span', { style: S.optionDesc }, item.desc),
              ),
            )
          }),
          h(
            'div',
            { style: S.status },
            '当前生效：' + titleOf(state.downloadMode) + (state.saved ? '（已保存到本机设置）' : '（使用预设配置默认值）'),
          ),
        ),
        h(
          'p',
          { style: S.intro },
          '此设置只影响下载技能的策略指导，不会拦截或重写网络请求，也不会自动测速；实际测速与下载依赖当前对话可用的工具。',
        ),
      )
    }

    function apply(ctx) {
      ctx.effect(function () { return ctx.locale.register(NS, { zh: zh, en: en }) })
      ctx.slots.inject('settings.section', function () {
        return ctx.slots.register(
          {
            name: 'settings.section',
            id: 'blue-fat-fish',
            locale: NS,
            order: 26,
            label: function () {
              return '蓝色大肥鱼'
            },
          },
          SettingsPage,
        )
      })
      try {
        ctx.slots.inject('settings.section.icon', function () {
          return ctx.slots.register({ name: 'settings.section.icon', id: 'blue-fat-fish' }, SettingsIcon)
        })
      } catch (_error) {
        // Older hosts can still show the section with the default icon.
      }
    }

    return { inject: ['slots', 'locale'], apply: apply }
  },
})
