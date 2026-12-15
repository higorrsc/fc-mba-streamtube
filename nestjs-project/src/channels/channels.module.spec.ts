import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ChannelsModule } from './channels.module.js';
import { ChannelsService } from './channels.service.js';
import { Channel } from './entities/channel.entity.js';

describe('ChannelsModule', () => {
  let moduleRef: TestingModule;

  afterEach(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('compiles with TypeOrmModule.forFeature([Channel])', async () => {
    moduleRef = await Test.createTestingModule({
      imports: [ChannelsModule],
    })
      .overrideProvider(getRepositoryToken(Channel))
      .useValue({})
      .compile();

    expect(moduleRef.get(ChannelsService)).toBeInstanceOf(ChannelsService);
  });
});
