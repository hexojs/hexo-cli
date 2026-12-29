import chai from 'chai';
import sinon, { type SinonStub } from 'sinon';
import * as fs from 'hexo-fs';
import * as hexoLog from 'hexo-log';
import { join } from 'path';
import { magenta } from 'picocolors';
import resolve from 'resolve';
import Context from '../../lib/context';
import hexo from '../../lib/hexo';
chai.should();

describe('hexo', () => {
  const cwd = process.cwd();
  const { argv, exitCode, title } = process;
  const log = hexoLog.default();
  let call: SinonStub, sigint: SinonStub;

  beforeEach(() => {
    sinon.stub(hexoLog, 'default').returns(log);
    call = sinon.stub(Context.prototype, 'call').resolves();
    // Capture only the CLI's listener without sending SIGINT to Mocha.
    sigint = sinon.stub(process, 'on').callThrough().withArgs('SIGINT').returns(process);
  });

  afterEach(() => {
    sinon.restore();
    process.argv = argv;
    process.exitCode = exitCode;
    process.title = title;
  });

  it('run help if no specified command', async () => {
    await hexo(cwd, {_: []});
    call.calledOnceWith('help').should.be.true;
  });

  it('run specified command', async () => {
    await hexo(cwd, {_: ['version']});
    call.calledOnceWith('version').should.be.true;
  });

  it('run help if specified command not found', async () => {
    await hexo(cwd, {_: ['test']});
    call.calledOnceWith('help').should.be.true;
  });

  ['path', 'p', 'slug', 's'].forEach(key => {
    it(`${key} - number (issue hexo#4334)`, async () => {
      const flag = key.length === 1 ? `-${key}` : `--${key}`;
      process.argv = ['node', 'hexo', 'new', flag, '123', 'test'];

      await hexo(cwd, undefined);
      call.firstCall.args[1][key].should.equal('123');
    });
  });

  it('should call init() method', async () => {
    const init = sinon.spy(Context.prototype, 'init');
    await hexo(cwd, {_: []});
    init.calledOnce.should.be.true;
    init.calledBefore(call).should.be.true;
  });

  it('should handle HexoNotFoundError properly', async () => {
    const error = sinon.stub(log, 'error');
    const fatal = sinon.stub(log, 'fatal');
    sinon.stub(fs, 'readFile').resolves('{"hexo": {}}');
    sinon.stub(resolve, 'sync').throws(new Error('test'));

    await hexo('dummy', {_: ['test']});

    error.args[0][0].should.eql('test');
    error.args[1].should.eql(['Local hexo loading failed in %s', magenta('dummy')]);
    error.args[2][0].should.eql('Try running: \'rm -rf node_modules && npm install --force\'');
    fatal.called.should.be.false;
    chai.expect(process.exitCode).to.equal(2);
  });

  it('should handle other Error properly', async () => {
    const fatal = sinon.stub(log, 'fatal');
    const error = new Error('error');
    sinon.stub(Context.prototype, 'init').throws(error);

    await hexo(cwd, {_: ['test']});

    fatal.calledOnceWith(error).should.be.true;
    chai.expect(process.exitCode).to.equal(2);
  });

  it('should watch SIGINT signal', async () => {
    const info = sinon.stub(log, 'info');
    const unwatch = sinon.spy(Context.prototype, 'unwatch');
    const exit = sinon.stub(process, 'exit');
    call.callsFake(async () => {
      sigint.yield();
    });

    await hexo(cwd, {_: ['help']});

    [
      'Good bye',
      'See you again',
      'Farewell',
      'Have a nice day',
      'Bye!',
      'Catch you later'
    ].includes(info.firstCall.args[0]).should.be.true;
    unwatch.calledOnce.should.be.true;
    exit.calledOnce.should.be.true;
  });

  it('load hexo module in parent folder recursively', async () => {
    const child = join(cwd, 'source');
    const readFile = sinon.stub(fs, 'readFile');
    readFile.withArgs(join(child, 'package.json')).rejects({ code: 'ENOENT' });
    readFile.withArgs(join(cwd, 'package.json')).resolves('{"hexo": {}}');
    const lookup = sinon.stub(resolve, 'sync').returns(require.resolve('../../lib/context.ts'));

    await hexo(child, {_: ['version']});

    lookup.calledOnceWith('hexo', { basedir: cwd }).should.be.true;
    call.calledOnceWith('version').should.be.true;
  });
});
