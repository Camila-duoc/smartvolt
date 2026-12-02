package cl.smartvolt.backend.service;

import cl.smartvolt.backend.model.Asistencia;
import cl.smartvolt.backend.repository.AsistenciaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class AsistenciaService {
    @Autowired
    private AsistenciaRepository asistenciaRepository;

    public List<Asistencia> listarAsistencias(String siteId, String workerId) {
        if (siteId != null && workerId != null) {
            return asistenciaRepository.findBySiteIdAndWorkerId(siteId, workerId);
        } else if (siteId != null) {
            return asistenciaRepository.findBySiteId(siteId);
        } else if (workerId != null) {
            return asistenciaRepository.findByWorkerId(workerId);
        }
        return asistenciaRepository.findAll();
    }

    public Asistencia guardarAsistencia(Asistencia asistencia) {
        return asistenciaRepository.save(asistencia);
    }
}
