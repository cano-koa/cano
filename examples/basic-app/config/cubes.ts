import ControllersCube from 'cano-cube-controllers';
import ServicesCube from 'cano-cube-services';
import PoliciesCube from 'cano-cube-policies';
import RoutersCube from 'cano-cube-routers';
import MongooseCube from 'cano-cube-mongoose';
import PassportCube from 'cano-cube-passport';
import ErrorCube from 'cano-cube-error';

export default [
  ErrorCube,
  PassportCube,
  MongooseCube,
  ServicesCube,
  ControllersCube,
  PoliciesCube,
  RoutersCube,
];
