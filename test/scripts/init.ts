import chai from 'chai';
import { join } from 'path';
import commandExists from 'command-exists';
import { listDir, rmdir, createReadStream, writeFile } from 'hexo-fs';
import * as hexoUtil from 'hexo-util';
import sinon, { type SinonStub } from 'sinon';
import initConsole from '../../lib/console/init';
import Context from '../../lib/context';
chai.should();

const assetDir = join(__dirname, '../../assets');

describe('init', () => {
  const baseDir = join(__dirname, 'init_test');
  const hexo = new Context(baseDir, { silent: true });
  const init = initConsole.bind(hexo);
  let assets: string[] = [];
  let spawn: SinonStub;

  async function rmDir(path: string) {
    try {
      await rmdir(path);
    } catch (err: any) {
      if (err && err.code === 'ENOENT') return;
      throw err;
    }
  }

  function pipeStream(rs: ReturnType<typeof createReadStream>, ws: ReturnType<typeof hexoUtil.createSha1Hash>) {
    return new Promise((resolve, reject) => {
      rs.pipe(ws)
        .on('error', reject)
        .on('finish', resolve);
    });
  }

  async function compareFile(a: string, b: string) {
    const streamA = hexoUtil.createSha1Hash();
    const streamB = hexoUtil.createSha1Hash();

    await Promise.all([
      pipeStream(createReadStream(a), streamA),
      pipeStream(createReadStream(b), streamB)
    ]);

    return streamA.read().equals(streamB.read());
  }

  async function check(path: string) {
    for (const item of assets) {
      const result = await compareFile(
        join(assetDir, item),
        join(path, item)
      );

      result.should.be.true;
    }
  }

  beforeEach(() => {
    sinon.stub(commandExists, 'sync').returns(false);
    spawn = sinon.stub().rejects(new Error('spawn is not available'));
    sinon.replaceGetter(hexoUtil, 'spawn', () => spawn);
  });

  afterEach(() => sinon.restore());

  before(async () => {
    const files = await listDir(assetDir);
    assets = files;
  });

  after(async () => await rmDir(baseDir));

  it('current path', async () => {
    await init({_: []});
    await check(baseDir);
  });

  it('relative path', async () => {
    await init({_: ['test']});
    await check(join(baseDir, 'test'));
  });

  it('unconventional path - 0x', async () => {
    await init({_: ['0x400']});
    await check(join(baseDir, '0x400'));
  });

  it('unconventional path - 0b', async () => {
    await init({_: ['0b101']});
    await check(join(baseDir, '0b101'));
  });

  it('unconventional path - 0o', async () => {
    await init({_: ['0o71']});
    await check(join(baseDir, '0o71'));
  });

  it('unconventional path - undefined', async () => {
    await init({_: ['undefined']});
    await check(join(baseDir, 'undefined'));
  });

  it('unconventional path - null', async () => {
    await init({_: ['null']});
    await check(join(baseDir, 'null'));
  });

  it('unconventional path - true', async () => {
    await init({_: ['true']});
    await check(join(baseDir, 'true'));
  });

  it('path multi-charset', async () => {
    await init({_: ['中文']});
    await check(join(baseDir, '中文'));
  });

  it('absolute path', async () => {
    const path = join(baseDir, 'absolute');

    await init({_: [path]});
    await check(path);
  });

  it('git clone', async () => {
    const target = join(baseDir, 'clone');
    spawn.callsFake(async () => {
      await writeFile(join(target, '.git', 'config'), '');
      await writeFile(join(target, '.gitmodules'), '');
      await writeFile(join(target, 'post.md'), 'post');
    });

    await init({_: ['clone'], install: false});

    spawn.calledOnceWith('git').should.be.true;
    const args = spawn.firstCall.args[1];
    args[0].should.equal('clone');
    args[args.length - 1].should.equal(target);
    const files = await listDir(target, { ignoreHidden: false });
    files.should.eql(['post.md']);
  });

  it('npm install', async () => {
    spawn.resolves();

    await init({_: ['npm'], clone: false});

    spawn.calledOnceWith('npm').should.be.true;
    const [, args, options] = spawn.firstCall.args;
    args[0].should.equal('install');
    options.cwd.should.equal(join(baseDir, 'npm'));
  });
});
