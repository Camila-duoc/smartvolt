package cl.smartvolt.backend.service;

import cl.smartvolt.backend.model.Solicitud;
import cl.smartvolt.backend.repository.SolicitudRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class SolicitudService {
    @Autowired
    private SolicitudRepository solicitudRepository;

    public List<Solicitud> listarSolicitudes(String siteId, String workerId) {
        if (siteId != null) {
            return solicitudRepository.findBySiteId(siteId);
        } else if (workerId != null) {
            return solicitudRepository.findByWorkerId(workerId);
        }
        return solicitudRepository.findAll();
    }

    public Solicitud guardarSolicitud(Solicitud solicitud) {
        return solicitudRepository.save(solicitud);
    }

    public Optional<Solicitud> actualizarEstado(String solicitudId, String estado, String notaCapataz) {
        Optional<Solicitud> opt = solicitudRepository.findById(solicitudId);
        if (opt.isPresent()) {
            Solicitud sol = opt.get();
            sol.setEstado(estado);
            if (notaCapataz != null) {
                sol.setNotaCapataz(notaCapataz);
            }
            return Optional.of(solicitudRepository.save(sol));
        }
        return Optional.empty();
    }
}
