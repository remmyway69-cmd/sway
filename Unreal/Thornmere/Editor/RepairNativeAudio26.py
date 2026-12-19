"""Optional native sound bank. Missing clips never prevent a campaign launch."""
from pathlib import Path
import runpy
import unreal

DEST = '/Game/Native/Audio26'


def repair():
    imported = 0
    try:
        root = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()))
        folder = root / 'Art' / 'Native' / 'Visual26' / 'Audio'
        bank = runpy.run_path(str(folder / 'BuildSoundBank.py'))
        missing = [cue for cue in bank['CUES'] if not (folder / ('TM26_' + cue + '.wav')).exists()]
        if missing:
            unreal.log('Generating local Thornmere sound bank.')
            bank['generate'](folder, missing)
        tools = unreal.AssetToolsHelpers.get_asset_tools()
        lib = unreal.EditorAssetLibrary
        for cue in bank['CUES']:
            stem = 'TM26_' + cue
            path = DEST + '/' + stem
            try:
                task = unreal.AssetImportTask()
                for prop, value in (('filename', str(folder / (stem + '.wav'))),
                                    ('destination_path', DEST), ('destination_name', stem),
                                    ('automated', True), ('replace_existing', True), ('save', True)):
                    task.set_editor_property(prop, value)
                tools.import_asset_tasks([task])
                sound = lib.load_asset(path) if lib.does_asset_exist(path) else None
                if not isinstance(sound, unreal.SoundWave):
                    raise RuntimeError('Expected SoundWave at ' + path)
                sound.set_editor_property('looping', cue == 'Ambience')
                if not lib.save_loaded_asset(sound, False):
                    raise RuntimeError('Could not save ' + path)
                imported += 1
            except Exception as exc:
                unreal.log_warning('Thornmere optional sound ' + cue + ' unavailable: ' + str(exc))
    except Exception as exc:
        unreal.log_warning('Thornmere optional audio import incomplete: ' + str(exc))
    unreal.log('THORNMERE SOUND WAVES SAVED: ' + str(imported))
    return imported


if __name__ == '__main__':
    repair()
