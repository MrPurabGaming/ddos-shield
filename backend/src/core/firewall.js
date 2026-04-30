const { execCommand } = require('../utils/exec');
const path = require('path');

const SET_NAME = 'ddos_blacklist';
const SET_TIMEOUT = 3600;
let initialized = false;

async function init() {
  try {
    await execCommand('ipset', ['list', SET_NAME]);
    initialized = true;
    return true;
  } catch {
    try {
      await execCommand('ipset', ['create', SET_NAME, 'hash:ip', 'timeout', String(SET_TIMEOUT), '-exist']);
      initialized = true;
      return true;
    } catch (e) {
      console.warn('[Firewall] ipset creation failed (need root?):', e.message);
      initialized = false;
      return false;
    }
  }
}

async function ensureIptablesRule() {
  try {
    await execCommand('iptables', ['-C', 'INPUT', '-m', 'set', '--match-set', SET_NAME, 'src', '-j', 'DROP']);
    return true;
  } catch {
    try {
      await execCommand('iptables', ['-I', 'INPUT', '1', '-m', 'set', '--match-set', SET_NAME, 'src', '-j', 'DROP']);
      return true;
    } catch (e) {
      console.warn('[Firewall] iptables rule failed:', e.message);
      return false;
    }
  }
}

async function blockIP(ip, timeout = null) {
  const args = ['add', SET_NAME, ip, '-exist'];
  if (timeout !== null) {
    args.push('timeout', String(timeout));
  }
  try {
    await execCommand('ipset', args);
    return { ip, blocked: true, timeout: timeout || SET_TIMEOUT };
  } catch (e) {
    console.error(`[Firewall] Failed to block ${ip}:`, e.message);
    return { ip, blocked: false, error: e.message };
  }
}

async function unblockIP(ip) {
  try {
    await execCommand('ipset', ['del', SET_NAME, ip]);
    return { ip, unblocked: true };
  } catch (e) {
    console.error(`[Firewall] Failed to unblock ${ip}:`, e.message);
    return { ip, unblocked: false, error: e.message };
  }
}

async function bulkBlock(ips, timeout = null) {
  const results = [];
  for (const ip of ips) {
    const result = await blockIP(ip, timeout);
    results.push(result);
  }
  return results;
}

async function bulkUnblock(ips) {
  const results = [];
  for (const ip of ips) {
    const result = await unblockIP(ip);
    results.push(result);
  }
  return results;
}

async function getBlockedIPs() {
  try {
    const output = await execCommand('ipset', ['list', SET_NAME]);
    const lines = output.split('\n');
    const ipRegex = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/;
    const ips = [];
    for (const line of lines) {
      const match = line.trim().match(ipRegex);
      if (match) ips.push(match[1]);
    }
    return ips;
  } catch {
    return [];
  }
}

async function flushSet() {
  try {
    await execCommand('ipset', ['flush', SET_NAME]);
    return true;
  } catch (e) {
    console.error('[Firewall] Flush failed:', e.message);
    return false;
  }
}

function isInitialized() {
  return initialized;
}

module.exports = {
  init,
  ensureIptablesRule,
  blockIP,
  unblockIP,
  bulkBlock,
  bulkUnblock,
  getBlockedIPs,
  flushSet,
  isInitialized,
  SET_NAME,
};
