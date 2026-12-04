// Chrome Proxy helper - popup
// In multi-profile mode each row is an expandable profile; in single-profile
// mode the active profile's proxy types are listed flat at the top level.

document.documentElement.lang = chrome.i18n.getUILanguage();

var CHEVRON_SVG = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5l3 3 3-3"/></svg>';

// Modes that are always offered but tucked behind the "More" row unless the
// profile is currently using one of them.
var SECONDARY_MODES = ['system', 'auto_detect'];
var initialRenderDone = false;

function modeDetail(p, mode) {
    if (!p) return '';
    switch (normalizeMode(mode)) {
        case 'http':
            return (p.http_host && p.http_port) ? (p.http_host + ':' + p.http_port) : '';
        case 'https':
            return (p.https_host && p.https_port) ? (p.https_host + ':' + p.https_port) : '';
        case 'socks':
            return (p.socks_host && p.socks_port)
                ? (resolveMode(p, 'socks').toUpperCase() + ' · ' + p.socks_host + ':' + p.socks_port)
                : '';
        case 'pac_url': {
            var pacType = normalizePacType(p.pac_type);
            var host = p.pac_script_url && p.pac_script_url[pacType.split(':')[0]];
            return host ? (pacType + host) : '';
        }
        default:
            return '';
    }
}

function buildModeRow(p, mode, current, showSubtext) {
    var $li = $('<li>').attr('data-apply', resolveMode(p, mode));
    if (mode === current) $li.addClass('current');
    var detail = modeDetail(p, mode);
    if (detail) $li.attr('title', detail);

    var $menu = $('<div>').addClass('menu')
        .append($('<div>').addClass('icon').html(modeIcon(mode)));

    if (showSubtext && detail) {
        $menu.append($('<div>').addClass('label-group')
            .append($('<span>').addClass('text').text(modeLabel(mode)))
            .append($('<span>').addClass('subtext').text(detail)));
    } else {
        $menu.append($('<span>').addClass('text').text(modeLabel(mode)));
    }

    $li.append($menu);
    return $li;
}

function buildModeList(p) {
    var $ul = $('<ul>').addClass('modes');
    var current = normalizeMode(p.mode);

    var primary = configuredModes(p).concat('direct');
    if (SECONDARY_MODES.indexOf(current) !== -1) primary.push(current);
    var extra = SECONDARY_MODES.filter(function(m) { return primary.indexOf(m) === -1; });

    primary.forEach(function(mode) { $ul.append(buildModeRow(p, mode, current)); });

    if (extra.length) {
        $ul.append($('<li>').addClass('modes-more')
            .append($('<div>').addClass('menu')
                .append($('<div>').addClass('icon').html(CHEVRON_SVG))
                .append($('<span>').addClass('text').text(i18nMessage('more_modes', 'More')))
                .append($('<span>').addClass('more-hint').text('(' + extra.map(modeLabel).join(' · ') + ')'))));
        extra.forEach(function(mode) {
            $ul.append(buildModeRow(p, mode, current).addClass('modes-extra'));
        });
    }
    return $ul;
}

function renderProfileList(profiles, activeId) {
    var $list = $('#profile-list').empty();
    Object.keys(profiles).forEach(function(id) {
        var p = profiles[id];
        var $item = $('<li>').addClass('profile-item').attr('data-profile-id', id);
        if (id === activeId) $item.addClass('active expanded');

        var $head = $('<div>').addClass('menu profile-head');
        $head.append($('<div>').addClass('icon').html(modeIcon(p.mode)));
        $head.append($('<div>').addClass('profile-name').text(p.name));
        $head.append($('<span>').addClass('chevron').html(CHEVRON_SVG));

        $item.append($head).append(buildModeList(p));
        $list.append($item);
    });
}

function renderSingleProfile(profiles, activeId) {
    var $list = $('#profile-list').empty();
    var p = activeId && profiles[activeId];
    if (!p) return;

    var current = normalizeMode(p.mode);
    var configured = configuredModes(p);
    var builtin = ['direct'].concat(SECONDARY_MODES);

    configured.forEach(function(mode) {
        $list.append(buildModeRow(p, mode, current, true).addClass('mode-row').attr('data-profile-id', activeId));
    });
    if (configured.length) {
        $list.append($('<li>').addClass('mode-divider').attr('aria-hidden', 'true'));
    }
    builtin.forEach(function(mode) {
        $list.append(buildModeRow(p, mode, current, false).addClass('mode-row').attr('data-profile-id', activeId));
    });
}

function refresh() {
    listProfiles(function(profiles, active, profileMode) {
        if (initialRenderDone) {
            document.body.classList.add('no-entrance');
        }
        if (profileMode === PROFILE_MODE_SINGLE) {
            renderSingleProfile(profiles, active);
        } else {
            renderProfileList(profiles, active);
        }
        initialRenderDone = true;
    });
}

function configProxy() {
    if (chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
    } else {
        window.open(chrome.runtime.getURL('options.html'));
    }
}

document.addEventListener('DOMContentLoaded', function() {
    document.querySelector('#config-proxy').addEventListener('click', configProxy);

    $('#profile-list').on('click', '.profile-head', function() {
        var $item = $(this).closest('.profile-item');
        var willExpand = !$item.hasClass('expanded');
        $('#profile-list .profile-item').removeClass('expanded');
        if (willExpand) $item.addClass('expanded');
    });

    $('#profile-list').on('click', '.modes-more', function() {
        $(this).closest('.modes').toggleClass('show-extra');
    });

    $('#profile-list').on('click', 'li[data-apply]', function() {
        var $li = $(this);
        var id = $li.attr('data-profile-id') || $li.closest('.profile-item').attr('data-profile-id');
        var mode = $li.attr('data-apply');
        if (!id || !mode) return;
        setActiveAndApplyMode(id, mode, refresh);
    });

    $('[data-i18n-content]').each(function() {
        var message = chrome.i18n.getMessage(this.getAttribute('data-i18n-content'));
        if (message) $(this).html(message);
    });

    ensureMigrated(refresh);
});

$(document).ready(function() {
    document.querySelector('.version').textContent = chrome.runtime.getManifest().version;
});
