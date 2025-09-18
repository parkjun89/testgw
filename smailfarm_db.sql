/*
SQLyog Ultimate v13.1.7 (64 bit)
MySQL - 5.6.11 : Database - smailfarm
*********************************************************************
*/

/*!40101 SET NAMES utf8 */;

/*!40101 SET SQL_MODE=''*/;

/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
CREATE DATABASE /*!32312 IF NOT EXISTS*/`smailfarm` /*!40100 DEFAULT CHARACTER SET utf8 */;

USE `smailfarm`;

/*Table structure for table `tb_raw_data` */

DROP TABLE IF EXISTS `tb_raw_data`;

CREATE TABLE `tb_raw_data` (
  `idx` int(8) NOT NULL AUTO_INCREMENT COMMENT '고유번호',
  `reg_date` datetime NOT NULL COMMENT '등록시간',
  `transaction_id` int(11) DEFAULT NULL,
  `data1` double DEFAULT NULL,
  `data2` double DEFAULT NULL,
  `data3` double DEFAULT NULL,
  `data4` double DEFAULT NULL,
  `data5` double DEFAULT NULL,
  `data6` double DEFAULT NULL,
  `data7` double DEFAULT NULL,
  `data8` double DEFAULT NULL,
  `data9` double DEFAULT NULL,
  `data10` double DEFAULT NULL,
  `data11` double DEFAULT NULL,
  `data12` double DEFAULT NULL,
  `data13` double DEFAULT NULL,
  `data14` double DEFAULT NULL,
  `data15` double DEFAULT NULL,
  `data16` double DEFAULT NULL,
  `data17` double DEFAULT NULL,
  `data18` double DEFAULT NULL,
  `data19` double DEFAULT NULL,
  `data20` double DEFAULT NULL,
  `data21` double DEFAULT NULL,
  `data22` double DEFAULT NULL,
  `data23` double DEFAULT NULL,
  `data24` double DEFAULT NULL,
  `data25` double DEFAULT NULL,
  `data26` double DEFAULT NULL,
  `data27` double DEFAULT NULL,
  `data28` double DEFAULT NULL,
  `data29` double DEFAULT NULL,
  `data30` double DEFAULT NULL,
  `data31` double DEFAULT NULL,
  `data32` double DEFAULT NULL,
  `data33` double DEFAULT NULL,
  `data34` double DEFAULT NULL,
  `data35` double DEFAULT NULL,
  `data36` double DEFAULT NULL,
  `data37` double DEFAULT NULL,
  `data38` double DEFAULT NULL,
  `data39` double DEFAULT NULL,
  `data40` double DEFAULT NULL,
  `data41` double DEFAULT NULL,
  `data42` double DEFAULT NULL,
  `data43` double DEFAULT NULL,
  `data44` double DEFAULT NULL,
  `data45` double DEFAULT NULL,
  `data46` double DEFAULT NULL,
  `data47` double DEFAULT NULL,
  `data48` double DEFAULT NULL,
  `data49` double DEFAULT NULL,
  `data50` double DEFAULT NULL,
  `data51` double DEFAULT NULL,
  `data52` double DEFAULT NULL,
  `data53` double DEFAULT NULL,
  `data54` double DEFAULT NULL,
  `data55` double DEFAULT NULL,
  `data56` double DEFAULT NULL,
  `data57` double DEFAULT NULL,
  `data58` double DEFAULT NULL,
  `data59` double DEFAULT NULL,
  `data60` double DEFAULT NULL,
  PRIMARY KEY (`idx`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;
