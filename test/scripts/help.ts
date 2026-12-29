import chai from 'chai';
import sinon from 'sinon';
import { readFile } from 'hexo-fs';
import { join } from 'path';
import { format } from 'util';
import helpConsole from '../../lib/console/help';
import Context from '../../lib/context';
import registerConsole from '../../lib/console/index';
chai.should();

describe('help', () => {
  const hexo = new Context();
  registerConsole(hexo);

  afterEach(() => sinon.restore());

  async function help(args: Parameters<typeof helpConsole>[0]) {
    const log = sinon.stub(console, 'log');
    await helpConsole.call(hexo, args);
    return log.args.map(args => format(...args)).join('\n');
  }

  it('show global help', async () => {
    const output = await help({_: []});

    output.should.contain('Usage: hexo <command>');
  });

  it('show help on a command', async () => {
    const output = await help({_: ['init']});

    output.should.contain('Usage: hexo init');
  });

  it('show help on a command with alias', async () => {
    const output = await help({_: ['i']});

    output.should.contain('Usage: hexo init');
  });

  it('show command description', async () => {
    const output = await help({_: ['init']});

    output.should.contain(`Description:\n${hexo.extend.console.get('init').options!.desc}`);
  });

  it('show command usage', async () => {
    const output = await help({_: ['init']});

    output.should.contain(`Usage: hexo init ${hexo.extend.console.get('init').options!.usage}`);
  });

  it('show command arguments', async () => {
    const output = await help({_: ['init']});

    hexo.extend.console.get('init').options!.arguments!.forEach(arg => {
      output.should.contain(arg.name);
      output.should.contain(arg.desc);
    });
  });

  it('show command options', async () => {
    const output = await help({_: ['init']});

    hexo.extend.console.get('init').options!.options!.forEach(option => {
      output.should.contain(option.name);
      output.should.contain(option.desc);
    });
  });

  it('show version info', async () => {
    const call = sinon.stub(hexo, 'call').resolves();

    await helpConsole.call(hexo, {_: [], version: true});

    call.calledWith('version').should.be.true;
  });

  it('show console list', async () => {
    const output = await help({_: [], consoleList: true});

    output.should.eql(Object.keys(hexo.extend.console.list()).join('\n'));
  });

  it('show completion script', async () => {
    const output = await help({_: [], completion: 'bash'});

    const script = await readFile(join(__dirname, '../../completion/bash'));
    script.should.eql(output);
  });
});
