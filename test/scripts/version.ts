import chai from 'chai';
import sinon from 'sinon';
import Context from '../../lib/context';
import { platform, release } from 'os';
import { format } from 'util';
import { version as cliVersion } from '../../package.json';
import versionConsole from '../../lib/console/version';
import { spawn } from 'hexo-util';
chai.should();

describe('version', () => {
  afterEach(() => sinon.restore());

  async function version(hexo: Context) {
    const log = sinon.stub(console, 'log');
    await versionConsole.call(hexo);
    return log.args.map(args => format(...args)).join('\n');
  }

  it('show version info', async () => {
    const output = await version(new Context());
    const expected: string[] = [];

    Object.keys(process.versions).forEach(key => {
      expected.push(`${key}: ${process.versions[key]}`);
    });

    output.should.contain(`hexo-cli: ${cliVersion}`);
    output.should.contain(`os: ${platform()} ${release()}`);
    output.should.contain(expected.join('\n'));

    if (process.env.CI === 'true') {
      if (process.platform === 'darwin') {
        const osInfo = await spawn('sw_vers', '-productVersion');
        output.should.contain(`os: ${platform()} ${release()} ${osInfo}`);
      } else if (process.platform === 'linux') {
        const v = await spawn('cat', '/etc/os-release') as string;
        const distro = (v || '').match(/NAME="(.+)"/);
        output.should.contain(`os: ${platform()} ${release()} ${distro![1]}`);
      }
    }
  });

  it('show hexo version if available', async () => {
    const hexo = new Context();
    hexo.version = '3.2.1';

    const output = await version(hexo);
    output.should.contain(`hexo: ${hexo.version}`);
  });
});
